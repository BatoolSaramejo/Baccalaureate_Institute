import * as secretaryService from "../services/secretaryService.js";
import { asyncHandler, createError } from "../middlewares/Middleware.js";

export const createSecretary = asyncHandler(async (req, res) => {
  const {
    username,
    email,
    password,
    gender,
    age,
    phone,
    contractStartDate,
    contractEndDate,
  } = req.body;

  if (
    typeof username !== "string" ||
    !username.trim() ||
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    password.length < 8 ||
    !gender ||
    age === undefined ||
    age === null ||
    !phone ||
    !contractStartDate ||
    !contractEndDate
  ) {
    throw createError(
      "All fields are required. Password must be at least 8 characters.",
      400
    );
  }

  const secretary = await secretaryService.createSecretary(req.body);

  res.status(201).json({
    success: true,
    message: "Secretary created successfully.",
    data: secretary,
  });
});

export const getAllSecretaries = asyncHandler(async (req, res) => {
  const secretaries = await secretaryService.getSecretaries(req.query.status);
  res.status(200).json({ success: true, data: secretaries });
});

export const getSecretary = asyncHandler(async (req, res) => {
  const secretary = await secretaryService.getSecretaryById(req.params.id);
  res.status(200).json({ success: true, data: secretary });
});

export const updateSecretary = asyncHandler(async (req, res) => {
  const allowed = ["gender", "age", "phone", "contractStartDate", "contractEndDate"];
  const hasAny = allowed.some((key) => req.body[key] !== undefined);

  if (!hasAny) {
    throw createError(
      `Provide at least one field to update: ${allowed.join(", ")}.`,
      400
    );
  }

  const secretary = await secretaryService.updateSecretary(
    req.params.id,
    req.body
  );

  res.status(200).json({
    success: true,
    message: "Secretary updated successfully.",
    data: secretary,
  });
});

export const terminateSecretary = asyncHandler(async (req, res) => {
  const { reason } = req.body;

  if (typeof reason !== "string" || !reason.trim()) {
    throw createError("Termination reason is required.", 400);
  }

  const secretary = await secretaryService.terminateSecretary(
    req.params.id,
    reason.trim()
  );

  res.status(200).json({
    success: true,
    message: "Secretary terminated successfully.",
    data: secretary,
  });
});