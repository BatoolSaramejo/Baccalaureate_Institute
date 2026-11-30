import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.js";
import Secretary from "../models/Secretary.js";
import { archiveRecord } from "./archiveService.js";
import { createError } from "../middlewares/Middleware.js";
import ArchivedRecord from "../models/ArchivedRecord.js";

export const createSecretary = async (data) => {
  const {
    username,
    email,
    password,
    gender,
    age,
    phone,
    contractStartDate,
    contractEndDate,
  } = data;

  const normalizedUsername = username.trim();
  const normalizedEmail = email.trim().toLowerCase();

  const start = new Date(contractStartDate);
  const end = new Date(contractEndDate);

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end <= start
  ) {
    throw createError("Invalid contract dates.", 400);
  }

  if (!["male", "female"].includes(gender)) {
    throw createError("Gender must be male or female.", 400);
  }

  if (!Number.isInteger(Number(age)) || Number(age) <= 0) {
    throw createError("Age must be a positive integer.", 400);
  }

  if (typeof phone !== "string" || !phone.trim()) {
    throw createError("Valid phone number is required.", 400);
  }

  const exists = await User.findOne({
    $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
  });

  if (exists) {
    throw createError("Username or email already exists.", 409);
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  let user;

  try {
    user = await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      password: hashedPassword,
      role: "secretary",
    });

    const secretary = await Secretary.create({
      userId: user._id,
      gender,
      age: Number(age),
      phone: phone.trim(),
      contractStartDate: start,
      contractEndDate: end,
    });

    return {
      id: secretary._id,
      username: user.username,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      gender: secretary.gender,
      age: secretary.age,
      phone: secretary.phone,
      contractStartDate: secretary.contractStartDate,
      contractEndDate: secretary.contractEndDate,
      status: secretary.status,
    };
  } catch (error) {
    if (user) {
      await User.findByIdAndDelete(user._id).catch(() => {});
    }

    if (error.code === 11000) {
      throw createError("Username or email already exists.", 409);
    }

    throw error;
  }
};

export const getSecretaries = async (status) => {
  const filter = {};

  if (status !== undefined) {
    if (!["active", "terminated"].includes(status)) {
      throw createError("Invalid secretary status.", 400);
    }

    filter.status = status;
  }

  return Secretary.find(filter)
    .populate("userId", "username email isActive")
    .sort({ createdAt: -1 });
};

export const getSecretaryById = async (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid secretary ID.", 400);
  }

  const secretary = await Secretary.findById(id).populate(
    "userId",
    "username email isActive",
  );

  if (!secretary) {
    throw createError("Secretary not found.", 404);
  }

  return secretary;
};

export const updateSecretary = async (id, data) => {
  const secretary = await Secretary.findById(id);

  if (!secretary) {
    throw createError("Secretary not found.", 404);
  }

  if (secretary.status === "terminated") {
    throw createError("Cannot edit a terminated secretary.", 409);
  }

  const { gender, age, phone, contractStartDate, contractEndDate } = data;

  if (gender !== undefined) {
    if (!["male", "female"].includes(gender)) {
      throw createError("Gender must be male or female.", 400);
    }

    secretary.gender = gender;
  }

  if (age !== undefined) {
    if (!Number.isInteger(Number(age)) || Number(age) <= 0) {
      throw createError("Age must be a positive integer.", 400);
    }

    secretary.age = Number(age);
  }

  if (phone !== undefined) {
    if (typeof phone !== "string" || !phone.trim()) {
      throw createError("Phone cannot be empty.", 400);
    }

    secretary.phone = phone.trim();
  }

  if (contractStartDate !== undefined) {
    const start = new Date(contractStartDate);

    if (Number.isNaN(start.getTime())) {
      throw createError("Invalid contract start date.", 400);
    }

    secretary.contractStartDate = start;
  }

  if (contractEndDate !== undefined) {
    const end = new Date(contractEndDate);

    if (Number.isNaN(end.getTime())) {
      throw createError("Invalid contract end date.", 400);
    }

    secretary.contractEndDate = end;
  }

  if (secretary.contractEndDate <= secretary.contractStartDate) {
    throw createError("Contract end date must be after start date.", 400);
  }

  await secretary.save();

  return getSecretaryById(id);
};

export const terminateSecretary = async (id, reason) => {
  const secretary = await Secretary.findById(id);

  if (!secretary) {
    throw createError("Secretary not found.", 404);
  }

  if (secretary.status === "terminated") {
    throw createError("Secretary is already terminated.", 409);
  }

  const user = await User.findById(secretary.userId);

  if (!user) {
    throw createError("Secretary user account not found.", 409);
  }

  // Archive the original data before making changes.
  const archive = await archiveRecord({
    originalId: secretary._id,
    entityType: "secretary",
    reason,
    archivedData: {
      user: user.toObject(),
      profile: secretary.toObject(),
    },
  });

  try {
    // Terminate the secretary.
    const updatedSecretary = await Secretary.updateOne(
      { _id: secretary._id, status: "active" },
      { $set: { status: "terminated" } },
    );

    if (updatedSecretary.modifiedCount !== 1) {
      throw createError("Secretary status could not be updated.", 409);
    }

    // Deactivate the user account.
    const updatedUser = await User.updateOne(
      { _id: user._id, isActive: true },
      { $set: { isActive: false } },
    );

    if (updatedUser.modifiedCount !== 1) {
      throw createError("Secretary account could not be deactivated.", 409);
    }
  } catch (error) {
    // Best-effort rollback if one of the updates fails.
    await Secretary.updateOne(
      { _id: secretary._id, status: "terminated" },
      { $set: { status: "active" } },
    ).catch(() => {});

    await User.updateOne(
      { _id: user._id, isActive: false },
      { $set: { isActive: true } },
    ).catch(() => {});

    // Remove the archive created by this failed attempt.
    if (archive?._id) {
      await ArchivedRecord.deleteOne({
        _id: archive._id,
      }).catch(() => {});
    }

    throw error;
  }

  return getSecretaryById(id);
};
