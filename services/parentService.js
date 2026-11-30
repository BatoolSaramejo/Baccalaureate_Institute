import mongoose from "mongoose";
import Parent from "../models/Parent.js";
import Student from "../models/Student.js";
import User from "../models/User.js";
import ArchivedRecord from "../models/ArchivedRecord.js";
import { archiveRecord } from "./archiveService.js";
import {
  assertEmailAvailable,
  createUserWithRole,
  removeUser,
} from "./userService.js";
import { createError } from "../middlewares/Middleware.js";

const USER_FIELDS = "username email isActive";
const PARENT_STATUSES = ["active", "deleted"];

const requireText = (value, message) => {
  if (typeof value !== "string" || !value.trim()) {
    throw createError(message, 400);
  }
  return value.trim();
};

// Creates User(role parent) + Parent. Returns the raw documents.
// Also used by studentService when a student is created with a new parent.
export const createParentAccount = async (data) => {
  const phone = requireText(data.phone, "Valid phone number is required.");
  const relationship = requireText(
    data.relationship,
    "Relationship is required."
  );

  const user = await createUserWithRole(data, "parent");

  try {
    const parent = await Parent.create({
      userId: user._id,
      phone,
      relationship,
    });
    return { user, parent };
  } catch (error) {
    await removeUser(user._id);
    throw error;
  }
};

export const createParent = async (data) => {
  const { user, parent } = await createParentAccount(data);

  return {
    id: parent._id,
    username: user.username,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    phone: parent.phone,
    relationship: parent.relationship,
    status: parent.status,
  };
};

// By default deleted parents are hidden. Pass status = "deleted" to see them.
// Documents created before the status field existed count as active.
export const getParents = async (status) => {
  const filter = {};

  if (status !== undefined) {
    if (!PARENT_STATUSES.includes(status)) {
      throw createError("Invalid parent status.", 400);
    }
  }

  filter.status = status === "deleted" ? "deleted" : { $ne: "deleted" };

  return Parent.find(filter)
    .populate("userId", USER_FIELDS)
    .sort({ createdAt: -1 });
};

export const getParentById = async (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid parent ID.", 400);
  }

  const parent = await Parent.findById(id).populate("userId", USER_FIELDS);

  if (!parent) {
    throw createError("Parent not found.", 404);
  }

  const children = await Student.find({ parentId: parent._id })
    .select("branch status userId")
    .populate("userId", "username email");

  return { ...parent.toObject(), children };
};

// Contact data only: phone, relationship, email
export const updateParent = async (id, data) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid parent ID.", 400);
  }

  const parent = await Parent.findById(id);

  if (!parent) {
    throw createError("Parent not found.", 404);
  }

  if (parent.status === "deleted") {
    throw createError("Cannot edit a deleted parent.", 409);
  }

  const { phone, relationship, email } = data;

  if (phone !== undefined) {
    parent.phone = requireText(phone, "Phone cannot be empty.");
  }
  if (relationship !== undefined) {
    parent.relationship = requireText(
      relationship,
      "Relationship cannot be empty."
    );
  }

  let normalizedEmail;
  if (email !== undefined) {
    normalizedEmail = await assertEmailAvailable(email, parent.userId);
  }

  await parent.save();

  if (normalizedEmail) {
    await User.updateOne(
      { _id: parent.userId },
      { $set: { email: normalizedEmail } }
    );
  }

  return getParentById(id);
};

// Soft delete: archive a snapshot, mark the parent as deleted, disable login.
// Blocked while the parent still has active students, and for the hidden
// "own guardian" profile of a student (withdraw the student instead).
export const softDeleteParent = async (id, reason) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid parent ID.", 400);
  }

  const cleanReason = requireText(reason, "Deletion reason is required.");

  const parent = await Parent.findById(id);

  if (!parent) {
    throw createError("Parent not found.", 404);
  }

  if (parent.status === "deleted") {
    throw createError("Parent is already deleted.", 409);
  }

  if (await Student.exists({ userId: parent.userId })) {
    throw createError(
      "This is a student's own guardian profile. Withdraw the student instead.",
      409
    );
  }

  const activeChildren = await Student.countDocuments({
    parentId: parent._id,
    status: "active",
  });

  if (activeChildren > 0) {
    throw createError(
      `Parent still has ${activeChildren} active student(s). Reassign or withdraw them first.`,
      409
    );
  }

  const user = await User.findById(parent.userId);

  if (!user) {
    throw createError("Parent user account not found.", 409);
  }

  // 1) Archive the snapshot first
  const archive = await archiveRecord({
    originalId: parent._id,
    entityType: "parent",
    reason: cleanReason,
    archivedData: {
      user: user.toObject(),
      profile: parent.toObject(),
    },
  });

  // Track what THIS request changed, so rollback only undoes our own changes
  let parentUpdated = false;
  let userUpdated = false;

  try {
    const parentResult = await Parent.updateOne(
      { _id: parent._id, status: { $ne: "deleted" } },
      { $set: { status: "deleted" } }
    );

    if (parentResult.modifiedCount !== 1) {
      throw createError("Parent is already deleted.", 409);
    }
    parentUpdated = true;

    const userResult = await User.updateOne(
      { _id: user._id, isActive: true },
      { $set: { isActive: false } }
    );

    if (userResult.modifiedCount !== 1) {
      throw createError("Parent account could not be deactivated.", 409);
    }
    userUpdated = true;
  } catch (error) {
    // Best-effort rollback
    if (userUpdated) {
      await User.updateOne(
        { _id: user._id },
        { $set: { isActive: true } }
      ).catch(() => {});
    }
    if (parentUpdated) {
      await Parent.updateOne(
        { _id: parent._id },
        { $set: { status: "active" } }
      ).catch(() => {});
    }
    await ArchivedRecord.deleteOne({ _id: archive._id }).catch(() => {});

    throw error;
  }

  return getParentById(id);
};