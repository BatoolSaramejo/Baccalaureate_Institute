
import User from "../models/User.js";
import bcrypt from "bcryptjs";
import { createError } from "../middlewares/Middleware.js";

export const normalizeEmail = (email) => {
  if (typeof email !== "string" || !email.trim()) {
    throw createError("Valid email is required.", 400);
  }

  return email.trim().toLowerCase();
};

export const parseDate = (value, label) => {
  if (
    value === undefined ||
    value === null ||
    value === "" 
  ) {
    throw createError(`Invalid ${label}.`, 400);
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw createError(`Invalid ${label}.`, 400);
  }

  return date;
};

export const assertEmailAvailable = async (email, excludeUserId) => {
  const normalized = normalizeEmail(email);
  const filter = { email: normalized };

  if (excludeUserId) {
    filter._id = { $ne: excludeUserId };
  }

  if (await User.exists(filter)) {
    throw createError("Email already exists.", 409);
  }

  return normalized;
};

export const getUsers = async () =>
  User.find().select("-password");

export const createUserWithRole = async (data, role) => {
  const { username, email, password } = data;

  if (typeof username !== "string" || !username.trim()) {
    throw createError("Username is required.", 400);
  }

  if (typeof password !== "string" || password.length < 8) {
    throw createError("Password must be at least 8 characters.", 400);
  }

  if (!["secretary", "parent", "student","teacher"].includes(role)) {
    throw createError("Invalid role for account creation.", 400);
  }

  const normalizedUsername = username.trim();
  const normalizedEmail = normalizeEmail(email);

  const exists = await User.findOne({
    $or: [
      { email: normalizedEmail },
      { username: normalizedUsername },
    ],
  });

  if (exists) {
    throw createError("Username or email already exists.", 409);
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    return await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      password: hashedPassword,
      role,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw createError("Username or email already exists.", 409);
    }

    throw error;
  }
};

export const createUserAccount = async (data) => {
  return createUserWithRole(data, data.role);
};

export const removeUser = async (userId) => {
  return User.findByIdAndDelete(userId);
};
