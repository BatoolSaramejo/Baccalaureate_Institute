import * as teacherService from "../services/teacherService.js";
import { asyncHandler, createError } from "../middlewares/Middleware.js";

export const createTeacher = asyncHandler(async (req, res) => {
  const teacher = await teacherService.createTeacher(req.body);

  res.status(201).json({
    success: true,
    message: "Teacher created successfully.",
    data: teacher,
  });
});

export const getAllTeachers = asyncHandler(async (req, res) => {
  const teachers = await teacherService.getTeachers(req.query.status);
  res.status(200).json({ success: true, data: teachers });
});

export const getTeacher = asyncHandler(async (req, res) => {
  const teacher = await teacherService.getTeacherById(req.params.id);
  res.status(200).json({ success: true, data: teacher });
});

export const updateTeacher = asyncHandler(async (req, res) => {
  const allowed = [
    "specialization",
    "salary",
    "contractStartDate",
    "contractEndDate",
  ];

  if (!allowed.some((key) => req.body[key] !== undefined)) {
    throw createError(
      `Provide at least one field to update: ${allowed.join(", ")}.`,
      400
    );
  }

  const teacher = await teacherService.updateTeacher(req.params.id, req.body);

  res.status(200).json({
    success: true,
    message: "Teacher updated successfully.",
    data: teacher,
  });
});

export const terminateTeacher = asyncHandler(async (req, res) => {
  const { reason } = req.body;

  if (typeof reason !== "string" || !reason.trim()) {
    throw createError("Termination reason is required.", 400);
  }

  const teacher = await teacherService.terminateTeacher(
    req.params.id,
    reason.trim()
  );

  res.status(200).json({
    success: true,
    message: "Teacher terminated successfully.",
    data: teacher,
  });
});