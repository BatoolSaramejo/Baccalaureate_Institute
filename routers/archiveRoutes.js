import { Router } from "express";
import {
  getAllArchivedRecords,
  getArchivedRecord,
} from "../controllers/archiveController.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/roleMiddleware.js";

const archiveRouter = Router();

archiveRouter.use(authMiddleware, authorizeRoles("admin"));

archiveRouter.get("/", getAllArchivedRecords);
archiveRouter.get("/:id", getArchivedRecord);

export default archiveRouter;