import { Router } from "express";
import {
  createSecretary,
  getAllSecretaries,
  getSecretary,
  updateSecretary,
  terminateSecretary
} from "../controllers/secretaryController.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/roleMiddleware.js";

const secretaryRouter = Router();

// كل مسارات السكرتارية للأدمن فقط
secretaryRouter.use(authMiddleware, authorizeRoles("admin"));

secretaryRouter.route("/").post(createSecretary).get(getAllSecretaries);
secretaryRouter.route("/:id").get(getSecretary).patch(updateSecretary);
secretaryRouter.patch("/:id/terminate", terminateSecretary);

export default secretaryRouter;