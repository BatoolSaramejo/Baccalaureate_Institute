import { Router } from "express";
import { getDashboardStats } from "../controllers/adminController.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/roleMiddleware.js";

const adminRouter = Router();

adminRouter.use(authMiddleware, authorizeRoles("admin"));

adminRouter.get("/stats", getDashboardStats);

export default adminRouter;