import mongoose from "mongoose";
import User from "../models/User.js";
import Parent from "../models/Parent.js";
import Student from "../models/Student.js";
import { archiveRecord } from "./archiveService.js";
import { createParentAccount } from "./parentService.js";
import {
  assertEmailAvailable,
  createUserWithRole,
  removeUser,
} from "./userService.js";
import { createError } from "../middlewares/Middleware.js";
import ArchivedRecord from "../models/ArchivedRecord.js";
import { releaseStudentFromSection } from "./classSectionService.js";

const BRANCHES = ["scientific", "literary"];
const STUDENT_USER_FIELDS = "username email isActive";

const validateId = (id, label = "ID") => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError(`Invalid ${label}.`, 400);
  }
};

const validateBranch = (branch) => {
  if (!BRANCHES.includes(branch)) {
    throw createError("Branch must be scientific or literary.", 400);
  }
};

export const getStudentById = async (id) => {
  validateId(id, "student ID");

  const student = await Student.findById(id)
    .populate("userId", STUDENT_USER_FIELDS)
    .populate("classSectionId", "sectionNumber branch status")
    .populate({
      path: "parentId",
      populate: { path: "userId", select: STUDENT_USER_FIELDS },
    });

  if (!student) {
    throw createError("Student not found.", 404);
  }

  return student;
};

/**
 * Three ways to link a parent:
 *  1. data.parentId -> existing parent
 *  2. data.parent   -> create a new parent account together with the student
 *  3. neither       -> the student is his own guardian (needs data.phone)
 */
export const createStudent = async (data) => {
  const { branch, parentId, parent, phone } = data;

  validateBranch(branch);

  if (parentId && parent) {
    throw createError("Send either parentId or parent, not both.", 400);
  }

  let existingParent = null;

  if (parentId) {
    validateId(parentId, "parentId");
    existingParent = await Parent.findById(parentId);
    if (!existingParent) {
      throw createError("Parent not found.", 404);
    }
    if (existingParent.status === "deleted") {
      throw createError("This parent has been deleted.", 409);
    }
  }

  const selfGuardian = !parentId && !parent;

  if (selfGuardian && (typeof phone !== "string" || !phone.trim())) {
    throw createError(
      "phone is required when the student has no parent (own guardian).",
      400,
    );
  }

  let newParent = null;
  let studentUser = null;
  let selfParent = null;

  try {
    if (parent) {
      newParent = await createParentAccount(parent);
    }

    studentUser = await createUserWithRole(data, "student");

    let parentDoc = existingParent ?? newParent?.parent;

    if (selfGuardian) {
      selfParent = await Parent.create({
        userId: studentUser._id,
        phone: phone.trim(),
        relationship: "self",
      });
      parentDoc = selfParent;
    }

    const student = await Student.create({
      userId: studentUser._id,
      parentId: parentDoc._id,
      branch,
    });

    return await getStudentById(student._id);
  } catch (error) {
    // Manual rollback of everything created in this request
    if (selfParent)
      await Parent.deleteOne({ _id: selfParent._id }).catch(() => {});
    if (studentUser) await removeUser(studentUser._id);
    if (newParent) {
      await Parent.deleteOne({ _id: newParent.parent._id }).catch(() => {});
      await removeUser(newParent.user._id);
    }
    throw error;
  }
};

export const getStudents = async (query = {}) => {
  const filter = {};

  if (query.status) {
    if (
      !["active", "withdrawn", "expelled", "graduated"].includes(query.status)
    ) {
      throw createError("Invalid student status.", 400);
    }
    filter.status = query.status;
  }

  if (query.branch) {
    validateBranch(query.branch);
    filter.branch = query.branch;
  }

  if (query.parentId) {
    validateId(query.parentId, "parentId");
    filter.parentId = query.parentId;
  }

  return Student.find(filter)
    .populate("userId", STUDENT_USER_FIELDS)
    .populate({
      path: "parentId",
      populate: { path: "userId", select: "username email" },
    })
    .sort({ createdAt: -1 });
};

// Secretary can change: branch, parentId, email (contact data)
export const updateStudent = async (id, data) => {
  validateId(id, "student ID");

  const student = await Student.findById(id);

  if (!student) {
    throw createError("Student not found.", 404);
  }

  if (student.status !== "active") {
    throw createError("Only active students can be edited.", 409);
  }
  if (
    data.branch !== undefined &&
    data.branch !== student.branch &&
    student.classSectionId
  ) {
    throw createError(
      "Remove the student from his section before changing the branch.",
      409,
    );
  }

  const { branch, parentId, email } = data;

  if (branch !== undefined) {
    validateBranch(branch);
    student.branch = branch;
  }

  if (parentId !== undefined) {
    validateId(parentId, "parentId");
    if (!(await Parent.exists({ _id: parentId, status: { $ne: "deleted" } }))) {
      throw createError("Parent not found.", 404);
    }
    student.parentId = parentId;
  }

  let normalizedEmail;
  if (email !== undefined) {
    normalizedEmail = await assertEmailAvailable(email, student.userId);
  }

  await student.save();

  if (normalizedEmail) {
    await User.updateOne(
      { _id: student.userId },
      { $set: { email: normalizedEmail } },
    );
  }

  return getStudentById(id);
};

// Soft delete: archive a snapshot, mark the student, disable the login.
export const softDeleteStudent = async (id, reason, status = "withdrawn") => {
  validateId(id, "student ID");

  if (typeof reason !== "string" || !reason.trim()) {
    throw createError("Deletion reason is required.", 400);
  }

  if (!["withdrawn", "expelled"].includes(status)) {
    throw createError("Status must be withdrawn or expelled.", 400);
  }

  const student = await Student.findById(id);

  if (!student) {
    throw createError("Student not found.", 404);
  }

  if (student.status !== "active") {
    throw createError("Student is not active.", 409);
  }

  const user = await User.findById(student.userId);

  if (!user) {
    throw createError("Student user account not found.", 409);
  }

  const archive = await archiveRecord({
    originalId: student._id,
    entityType: "student",
    reason: reason.trim(),
    archivedData: {
      user: user.toObject(),
      profile: student.toObject(),
    },
  });

  let studentUpdated = false;
  let userUpdated = false;

  try {
    const studentResult = await Student.updateOne(
      { _id: student._id, status: "active" },
      { $set: { status } },
    );

    if (studentResult.modifiedCount !== 1) {
      throw createError("Student is not active.", 409);
    }
    studentUpdated = true;

    const userResult = await User.updateOne(
      { _id: user._id, isActive: true },
      { $set: { isActive: false } },
    );

    if (userResult.modifiedCount !== 1) {
      throw createError("Student account could not be deactivated.", 409);
    }
    userUpdated = true;
  } catch (error) {
    if (userUpdated) {
      await User.updateOne(
        { _id: user._id },
        { $set: { isActive: true } },
      ).catch(() => {});
    }
    if (studentUpdated) {
      await Student.updateOne(
        { _id: student._id },
        { $set: { status: "active" } },
      ).catch(() => {});
    }
    await ArchivedRecord.deleteOne({ _id: archive._id }).catch(() => {});

    throw error;
  }
  // Take the withdrawn / expelled student out of his section
  await releaseStudentFromSection(student._id).catch(() => {});
  return getStudentById(id);
};
