import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Secretary from "../models/Secretary.js";
import Teacher from "../models/Teacher.js";
import Student from "../models/Student.js";
import Parent from "../models/Parent.js";
import { createError } from "../middlewares/Middleware.js";

// Which profile collection belongs to which role (admin has no profile)
const PROFILE_MODELS = {
  secretary: Secretary,
  teacher: Teacher,
  student: Student,
  parent: Parent,
};

export const login = async (email, password) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  const normalizedEmail = email.trim().toLowerCase();

  // Find the user and include the password hash
  const user = await User.findOne({
    email: normalizedEmail,
  }).select("+password");

  // Check if the user exists
  if (!user) {
    throw new Error("INVALID_CREDENTIALS");
  }

  // Check if the account is active
  if (!user.isActive) {
    throw new Error("ACCOUNT_INACTIVE");
  }

  // Compare the entered password with the stored hash
  const isPasswordValid = await bcrypt.compare(
    password,
    user.password
  );

  if (!isPasswordValid) {
    throw new Error("INVALID_CREDENTIALS");
  }

  // Generate JWT
  const token = jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1h",
    }
  );

  // Return safe user data
  return {
    token,
    user: {
      id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
    },
  };
};

// Current logged-in user + his role profile (null for admin)
export const getMe = async (userId) => {
  const user = await User.findById(userId);

  if (!user || !user.isActive) {
    throw createError("User not found.", 404);
  }

  const ProfileModel = PROFILE_MODELS[user.role];
  const profile = ProfileModel
    ? await ProfileModel.findOne({ userId: user._id })
    : null;

  return {
    id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    profile,
  };
};

export const changePassword = async (userId, currentPassword, newPassword) => {
  const user = await User.findById(userId).select("+password");

  if (!user || !user.isActive) {
    throw createError("User not found.", 404);
  }

  const isCurrentValid = await bcrypt.compare(currentPassword, user.password);

  if (!isCurrentValid) {
    throw createError("Current password is incorrect.", 400);
  }

  const isSame = await bcrypt.compare(newPassword, user.password);

  if (isSame) {
    throw createError(
      "New password must be different from the current password.",
      400
    );
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  await User.updateOne(
    { _id: user._id },
    { $set: { password: hashedPassword } }
  );
};