import mongoose from "mongoose";
import ArchivedRecord from "../models/ArchivedRecord.js";
import { createError } from "../middlewares/Middleware.js";

const ALLOWED_ENTITY_TYPES = [
  "secretary",
  "teacher",
  "student",
  "parent",
  "invoice",
  "payment",
];

// `session` is optional: pass it to make the archive part of a transaction.
export const archiveRecord = async (
  { originalId, entityType, reason, archivedData },
  session
) => {
  if (!ALLOWED_ENTITY_TYPES.includes(entityType)) {
    throw createError("Invalid archive entity type.", 400);
  }

  const [record] = await ArchivedRecord.create(
    [{ originalId, entityType, reason, archivedData }],
    session ? { session } : undefined
  );

  return record;
};

// List: archivedData is left out to keep the response light.
// Use getArchivedRecordById to read the full snapshot.
export const getArchivedRecords = async (query = {}) => {
  const filter = {};

  if (query.entityType) {
    if (!ALLOWED_ENTITY_TYPES.includes(query.entityType)) {
      throw createError("Invalid archive entity type.", 400);
    }
    filter.entityType = query.entityType;
  }

  if (query.originalId) {
    if (!mongoose.isValidObjectId(query.originalId)) {
      throw createError("Invalid originalId.", 400);
    }
    filter.originalId = query.originalId;
  }

  return ArchivedRecord.find(filter)
    .select("-archivedData")
    .sort({ createdAt: -1 });
};

export const getArchivedRecordById = async (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid archive record ID.", 400);
  }

  const record = await ArchivedRecord.findById(id);

  if (!record) {
    throw createError("Archive record not found.", 404);
  }

  return record;
};