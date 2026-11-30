import * as sectionService from "../services/classSectionService.js";
import { asyncHandler, createError } from "../middlewares/Middleware.js";

export const createSection = asyncHandler(async (req, res) => {
  const { branch, sectionNumber } = req.body;

  if (!branch || sectionNumber === undefined || sectionNumber === null) {
    throw createError("branch and sectionNumber are required.", 400);
  }

  const section = await sectionService.createSection(req.body);

  res.status(201).json({
    success: true,
    message: "Section created successfully.",
    data: section,
  });
});

export const getAllSections = asyncHandler(async (req, res) => {
  const sections = await sectionService.getSections(req.query);
  res.status(200).json({ success: true, data: sections });
});

export const getSection = asyncHandler(async (req, res) => {
  const section = await sectionService.getSectionById(req.params.id);
  res.status(200).json({ success: true, data: section });
});

export const updateSection = asyncHandler(async (req, res) => {
  const allowed = ["sectionNumber", "status"];

  if (!allowed.some((key) => req.body[key] !== undefined)) {
    throw createError(
      `Provide at least one field to update: ${allowed.join(", ")}.`,
      400
    );
  }

  const section = await sectionService.updateSection(req.params.id, req.body);

  res.status(200).json({
    success: true,
    message: "Section updated successfully.",
    data: section,
  });
});

export const addStudent = asyncHandler(async (req, res) => {
  const { studentId } = req.body;

  if (!studentId) {
    throw createError("studentId is required.", 400);
  }

  const section = await sectionService.assignStudent(req.params.id, studentId);

  res.status(200).json({
    success: true,
    message: "Student added to the section.",
    data: section,
  });
});

export const removeStudent = asyncHandler(async (req, res) => {
  const section = await sectionService.removeStudent(
    req.params.id,
    req.params.studentId
  );

  res.status(200).json({
    success: true,
    message: "Student removed from the section.",
    data: section,
  });
});

export const addTeacher = asyncHandler(async (req, res) => {
  const { teacherId } = req.body;

  if (!teacherId) {
    throw createError("teacherId is required.", 400);
  }

  const section = await sectionService.assignTeacher(req.params.id, teacherId);

  res.status(200).json({
    success: true,
    message: "Teacher added to the section.",
    data: section,
  });
});

export const removeTeacher = asyncHandler(async (req, res) => {
  const section = await sectionService.removeTeacher(
    req.params.id,
    req.params.teacherId
  );

  res.status(200).json({
    success: true,
    message: "Teacher removed from the section.",
    data: section,
  });
});