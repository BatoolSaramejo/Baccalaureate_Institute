import * as parentService from "../services/parentService.js";
import { asyncHandler, createError } from "../middlewares/Middleware.js";

export const createParent = asyncHandler(async (req, res) => {
  const parent = await parentService.createParent(req.body);

  res.status(201).json({
    success: true,
    message: "Parent created successfully.",
    data: parent,
  });
});

export const getAllParents = asyncHandler(async (req, res) => {
  const parents = await parentService.getParents(req.query.status);
  res.status(200).json({ success: true, data: parents });
});

export const getParent = asyncHandler(async (req, res) => {
  const parent = await parentService.getParentById(req.params.id);
  res.status(200).json({ success: true, data: parent });
});

export const updateParent = asyncHandler(async (req, res) => {
  const allowed = ["phone", "relationship", "email"];

  if (!allowed.some((key) => req.body[key] !== undefined)) {
    throw createError(
      `Provide at least one field to update: ${allowed.join(", ")}.`,
      400
    );
  }

  const parent = await parentService.updateParent(req.params.id, req.body);

  res.status(200).json({
    success: true,
    message: "Parent updated successfully.",
    data: parent,
  });
});

export const softDeleteParent = asyncHandler(async (req, res) => {
  const { reason } = req.body;

  if (typeof reason !== "string" || !reason.trim()) {
    throw createError("Deletion reason is required.", 400);
  }

  const parent = await parentService.softDeleteParent(
    req.params.id,
    reason.trim()
  );

  res.status(200).json({
    success: true,
    message: "Parent soft-deleted successfully.",
    data: parent,
  });
});