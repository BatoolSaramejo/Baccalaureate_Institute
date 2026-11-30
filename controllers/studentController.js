import * as studentService from "../services/studentService.js";
import { asyncHandler, createError } from "../middlewares/Middleware.js";

export const createStudent = asyncHandler(async (req, res) => {
  const student = await studentService.createStudent(req.body);

  res.status(201).json({
    success: true,
    message: "Student created successfully.",
    data: student,
  });
});

export const getAllStudents = asyncHandler(async (req, res) => {
  const students = await studentService.getStudents(req.query);
  res.status(200).json({ success: true, data: students });
});

export const getStudent = asyncHandler(async (req, res) => {
  const student = await studentService.getStudentById(req.params.id);
  res.status(200).json({ success: true, data: student });
});

export const updateStudent = asyncHandler(async (req, res) => {
  const allowed = ["branch", "parentId", "email"];

  if (!allowed.some((key) => req.body[key] !== undefined)) {
    throw createError(
      `Provide at least one field to update: ${allowed.join(", ")}.`,
      400
    );
  }

  const student = await studentService.updateStudent(req.params.id, req.body);

  res.status(200).json({
    success: true,
    message: "Student updated successfully.",
    data: student,
  });
});

export const softDeleteStudent = asyncHandler(async (req, res) => {
  const { reason, status } = req.body;

  if (typeof reason !== "string" || !reason.trim()) {
    throw createError("Deletion reason is required.", 400);
  }

  const student = await studentService.softDeleteStudent(
    req.params.id,
    reason,
    status
  );

  res.status(200).json({
    success: true,
    message: "Student soft-deleted successfully.",
    data: student,
  });
});