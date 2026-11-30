import mongoose from "mongoose";
import User from "../models/User.js";
import Teacher from "../models/Teacher.js";
import { archiveRecord } from "./archiveService.js";
import { createUserWithRole, parseDate, removeUser } from "./userService.js";
import { createError } from "../middlewares/Middleware.js";
import ArchivedRecord from "../models/ArchivedRecord.js";
import { releaseTeacherFromSections } from "./classSectionService.js";

const USER_FIELDS = "username email isActive";

const parseSalary = (salary) => {
  if (salary === undefined || salary === null || salary === "") {
    throw createError("Salary is required.", 400);
  }
  const value = Number(salary);
  if (!Number.isFinite(value) || value < 0) {
    throw createError("Salary must be a non-negative number.", 400);
  }
  return value;
};

const parseSpecialization = (value) => {
  if (typeof value !== "string" || !value.trim()) {
    throw createError("Specialization is required.", 400);
  }
  return value.trim();
};

export const createTeacher = async (data) => {
  const specialization = parseSpecialization(data.specialization);
  const salary = parseSalary(data.salary);
  const start = parseDate(data.contractStartDate, "contract start date");
  const end = parseDate(data.contractEndDate, "contract end date");

  if (end <= start) {
    throw createError("Contract end date must be after start date.", 400);
  }

  const user = await createUserWithRole(data, "teacher");

  try {
    const teacher = await Teacher.create({
      userId: user._id,
      specialization,
      salary,
      contractStartDate: start,
      contractEndDate: end,
    });

    return {
      id: teacher._id,
      username: user.username,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      specialization: teacher.specialization,
      salary: teacher.salary,
      contractStartDate: teacher.contractStartDate,
      contractEndDate: teacher.contractEndDate,
      status: teacher.status,
    };
  } catch (error) {
    await removeUser(user._id);
    throw error;
  }
};

export const getTeachers = async (status) => {
  const filter = {};

  if (status !== undefined) {
    if (!["active", "terminated"].includes(status)) {
      throw createError("Invalid teacher status.", 400);
    }
    filter.status = status;
  }

  return Teacher.find(filter)
    .populate("userId", USER_FIELDS)
    .sort({ createdAt: -1 });
};

export const getTeacherById = async (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid teacher ID.", 400);
  }

  const teacher = await Teacher.findById(id).populate("userId", USER_FIELDS);

  if (!teacher) {
    throw createError("Teacher not found.", 404);
  }

  return teacher;
};

export const updateTeacher = async (id, data) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid teacher ID.", 400);
  }

  const teacher = await Teacher.findById(id);

  if (!teacher) {
    throw createError("Teacher not found.", 404);
  }

  if (teacher.status === "terminated") {
    throw createError("Cannot edit a terminated teacher.", 409);
  }

  const { specialization, salary, contractStartDate, contractEndDate } = data;

  if (specialization !== undefined) {
    teacher.specialization = parseSpecialization(specialization);
  }
  if (salary !== undefined) {
    teacher.salary = parseSalary(salary);
  }
  if (contractStartDate !== undefined) {
    teacher.contractStartDate = parseDate(
      contractStartDate,
      "contract start date",
    );
  }
  if (contractEndDate !== undefined) {
    teacher.contractEndDate = parseDate(contractEndDate, "contract end date");
  }

  if (teacher.contractEndDate <= teacher.contractStartDate) {
    throw createError("Contract end date must be after start date.", 400);
  }

  await teacher.save();

  return getTeacherById(id);
};

export const terminateTeacher = async (id, reason) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid teacher ID.", 400);
  }

  const teacher = await Teacher.findById(id);

  if (!teacher) {
    throw createError("Teacher not found.", 404);
  }

  if (teacher.status === "terminated") {
    throw createError("Teacher is already terminated.", 409);
  }

  const user = await User.findById(teacher.userId);

  if (!user) {
    throw createError("Teacher user account not found.", 409);
  }

  // 1) Archive the snapshot first
  const archive = await archiveRecord({
    originalId: teacher._id,
    entityType: "teacher",
    reason,
    archivedData: {
      user: user.toObject(),
      profile: teacher.toObject(),
    },
  });

  // Track what THIS request changed, so rollback only undoes our own changes
  let teacherUpdated = false;
  let userUpdated = false;

  try {
    const teacherResult = await Teacher.updateOne(
      { _id: teacher._id, status: "active" },
      { $set: { status: "terminated" } },
    );

    if (teacherResult.modifiedCount !== 1) {
      throw createError("Teacher status could not be updated.", 409);
    }
    teacherUpdated = true;

    const userResult = await User.updateOne(
      { _id: user._id, isActive: true },
      { $set: { isActive: false } },
    );

    if (userResult.modifiedCount !== 1) {
      throw createError("Teacher account could not be deactivated.", 409);
    }
    userUpdated = true;
  } catch (error) {
    // Best-effort rollback
    if (userUpdated) {
      await User.updateOne(
        { _id: user._id },
        { $set: { isActive: true } },
      ).catch(() => {});
    }
    if (teacherUpdated) {
      await Teacher.updateOne(
        { _id: teacher._id },
        { $set: { status: "active" } },
      ).catch(() => {});
    }
    await ArchivedRecord.deleteOne({ _id: archive._id }).catch(() => {});

    throw error;
  }
  // Remove the terminated teacher from every section
  await releaseTeacherFromSections(teacher._id).catch(() => {});
  return getTeacherById(id);
};
