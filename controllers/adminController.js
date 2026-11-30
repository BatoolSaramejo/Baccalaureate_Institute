import * as adminService from "../services/adminService.js";
import { asyncHandler } from "../middlewares/Middleware.js";

export const getDashboardStats = asyncHandler(async (req, res) => {
  const stats = await adminService.getDashboardStats();
  res.status(200).json({ success: true, data: stats });
});