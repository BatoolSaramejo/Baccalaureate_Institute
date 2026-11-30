import * as archiveService from "../services/archiveService.js";
import { asyncHandler } from "../middlewares/Middleware.js";

export const getAllArchivedRecords = asyncHandler(async (req, res) => {
  const records = await archiveService.getArchivedRecords(req.query);
  res.status(200).json({ success: true, data: records });
});

export const getArchivedRecord = asyncHandler(async (req, res) => {
  const record = await archiveService.getArchivedRecordById(req.params.id);
  res.status(200).json({ success: true, data: record });
});