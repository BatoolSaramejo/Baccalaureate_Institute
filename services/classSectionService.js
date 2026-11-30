import mongoose from "mongoose";
import ClassSection from "../models/ClassSection.js";
import Student from "../models/Student.js";
import Teacher from "../models/Teacher.js";
import { createError } from "../middlewares/Middleware.js";

const BRANCHES = ["scientific", "literary"];
const STATUSES = ["active", "closed"];

const POPULATE = [
  {
    path: "teacherIds",
    select: "specialization status userId",
    populate: { path: "userId", select: "username email" },
  },
  {
    path: "studentIds",
    select: "branch status userId",
    populate: { path: "userId", select: "username email" },
  },
];

const validateId = (id, label = "ID") => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError(`Invalid ${label}.`, 400);
  }
};

const validateBranch = (branch) => {
  if (!BRANCHES.includes(branch)) {
    throw createError(
      "Branch must be scientific or literary.",
      400
    );
  }
};

const validateStatus = (status) => {
  if (!STATUSES.includes(status)) {
    throw createError("Status must be active or closed.", 400);
  }
};

const parseSectionNumber = (value) => {
  const number = Number(value);

  if (
    value === undefined ||
    value === null ||
    value === "" ||
    !Number.isInteger(number) ||
    number <= 0
  ) {
    throw createError("sectionNumber must be a positive integer.", 400);
  }

  return number;
};

// Plain document (no populate), used internally
const findSection = async (id) => {
  validateId(id, "section ID");

  const section = await ClassSection.findById(id);

  if (!section) {
    throw createError("Section not found.", 404);
  }

  return section;
};

const rethrowDuplicate = (error) => {
  if (error.code === 11000) {
    throw createError(
      "This section number already exists in this branch.",
      409
    );
  }
  throw error;
};

export const getSectionById = async (id) => {
  validateId(id, "section ID");

  const section = await ClassSection.findById(id).populate(POPULATE);

  if (!section) {
    throw createError("Section not found.", 404);
  }

  return section;
};

export const createSection = async (data) => {
  const { branch, sectionNumber } = data;

  validateBranch(branch);
  const number = parseSectionNumber(sectionNumber);

  try {
    return await ClassSection.create({
      branch,
      sectionNumber: number,
    });
  } catch (error) {
    rethrowDuplicate(error);
  }
};

export const getSections = async (query = {}) => {
  const filter = {};

  if (query.status) {
    validateStatus(query.status);
    filter.status = query.status;
  }

  if (query.branch) {
    validateBranch(query.branch);
    filter.branch = query.branch;
  }

  return ClassSection.find(filter).sort({ branch: 1, sectionNumber: 1 });
};

// Secretary can change: sectionNumber, status (active / closed)
export const updateSection = async (id, data) => {
  const section = await findSection(id);

  const { sectionNumber, status } = data;

  if (sectionNumber !== undefined) {
    section.sectionNumber = parseSectionNumber(sectionNumber);
  }

  if (status !== undefined) {
    validateStatus(status);
    section.status = status;
  }

  try {
    await section.save();
  } catch (error) {
    rethrowDuplicate(error);
  }

  return getSectionById(id);
};

/* ------------------------------ Students ------------------------------ */

// Puts a student in a section. If he is already in another section he is
// moved. Student.classSectionId and ClassSection.studentIds stay in sync.
export const assignStudent = async (sectionId, studentId) => {
  const section = await findSection(sectionId);

  if (section.status !== "active") {
    throw createError("Cannot add students to a closed section.", 409);
  }

  validateId(studentId, "studentId");

  const student = await Student.findById(studentId);

  if (!student) {
    throw createError("Student not found.", 404);
  }

  if (student.status !== "active") {
    throw createError("Only active students can join a section.", 409);
  }

  if (student.branch !== section.branch) {
    throw createError(
      "Student branch does not match the section branch.",
      400
    );
  }

  const previousSectionId = student.classSectionId ?? null;

  if (previousSectionId && previousSectionId.equals(section._id)) {
    throw createError("Student is already in this section.", 409);
  }

  let studentUpdated = false;
  let addedToSection = false;

  try {
    // 1) Point the student to the new section (only if nobody changed it)
    const studentResult = await Student.updateOne(
      { _id: student._id, status: "active", classSectionId: previousSectionId },
      { $set: { classSectionId: section._id } }
    );

    if (studentResult.modifiedCount !== 1) {
      throw createError(
        "Student was modified by another request. Try again.",
        409
      );
    }
    studentUpdated = true;

    // 2) Add him to the new section's list
    const sectionResult = await ClassSection.updateOne(
      { _id: section._id, status: "active" },
      { $addToSet: { studentIds: student._id } }
    );

    if (sectionResult.matchedCount !== 1) {
      throw createError("Cannot add students to a closed section.", 409);
    }
    addedToSection = true;

    // 3) Remove him from the old section's list
    if (previousSectionId) {
      await ClassSection.updateOne(
        { _id: previousSectionId },
        { $pull: { studentIds: student._id } }
      );
    }
  } catch (error) {
    // Best-effort rollback
    if (addedToSection) {
      await ClassSection.updateOne(
        { _id: section._id },
        { $pull: { studentIds: student._id } }
      ).catch(() => {});
    }

    if (studentUpdated) {
      await Student.updateOne(
        { _id: student._id },
        previousSectionId
          ? { $set: { classSectionId: previousSectionId } }
          : { $unset: { classSectionId: "" } }
      ).catch(() => {});
    }

    throw error;
  }

  return getSectionById(sectionId);
};

export const removeStudent = async (sectionId, studentId) => {
  const section = await findSection(sectionId);

  validateId(studentId, "studentId");

  const student = await Student.findById(studentId);

  if (!student) {
    throw createError("Student not found.", 404);
  }

  if (!student.classSectionId || !student.classSectionId.equals(section._id)) {
    throw createError("Student is not in this section.", 404);
  }

  const studentResult = await Student.updateOne(
    { _id: student._id, classSectionId: section._id },
    { $unset: { classSectionId: "" } }
  );

  if (studentResult.modifiedCount !== 1) {
    throw createError(
      "Student was modified by another request. Try again.",
      409
    );
  }

  try {
    await ClassSection.updateOne(
      { _id: section._id },
      { $pull: { studentIds: student._id } }
    );
  } catch (error) {
    await Student.updateOne(
      { _id: student._id },
      { $set: { classSectionId: section._id } }
    ).catch(() => {});

    throw error;
  }

  return getSectionById(sectionId);
};

/* ------------------------------ Teachers ------------------------------ */

export const assignTeacher = async (sectionId, teacherId) => {
  const section = await findSection(sectionId);

  if (section.status !== "active") {
    throw createError("Cannot add teachers to a closed section.", 409);
  }

  validateId(teacherId, "teacherId");

  const teacher = await Teacher.findById(teacherId);

  if (!teacher) {
    throw createError("Teacher not found.", 404);
  }

  if (teacher.status !== "active") {
    throw createError("Only active teachers can be assigned.", 409);
  }

  const result = await ClassSection.updateOne(
    { _id: section._id, status: "active", teacherIds: { $ne: teacher._id } },
    { $addToSet: { teacherIds: teacher._id } }
  );

  if (result.matchedCount !== 1) {
    throw createError("Teacher is already assigned to this section.", 409);
  }

  return getSectionById(sectionId);
};

export const removeTeacher = async (sectionId, teacherId) => {
  const section = await findSection(sectionId);

  validateId(teacherId, "teacherId");

  const result = await ClassSection.updateOne(
    { _id: section._id, teacherIds: teacherId },
    { $pull: { teacherIds: teacherId } }
  );

  if (result.matchedCount !== 1) {
    throw createError("Teacher is not assigned to this section.", 404);
  }

  return getSectionById(sectionId);
};

/* -------- Cleanup helpers used by studentService / teacherService -------- */

// Called after a student is withdrawn / expelled
export const releaseStudentFromSection = async (studentId) => {
  const student = await Student.findById(studentId).select("classSectionId");

  if (!student?.classSectionId) return;

  await ClassSection.updateOne(
    { _id: student.classSectionId },
    { $pull: { studentIds: student._id } }
  );

  await Student.updateOne(
    { _id: student._id },
    { $unset: { classSectionId: "" } }
  );
};

// Called after a teacher's contract is terminated
export const releaseTeacherFromSections = async (teacherId) => {
  await ClassSection.updateMany(
    { teacherIds: teacherId },
    { $pull: { teacherIds: teacherId } }
  );
};