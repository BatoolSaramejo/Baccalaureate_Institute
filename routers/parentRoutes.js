import { Router } from "express";
import {
  createParent,
  getAllParents,
  getParent,
  updateParent,
  softDeleteParent,
} from "../controllers/parentController.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/roleMiddleware.js";

const parentRouter = Router();

parentRouter.use(authMiddleware, authorizeRoles("secretary"));

parentRouter.route("/").post(createParent).get(getAllParents);
parentRouter.route("/:id").get(getParent).patch(updateParent);
parentRouter.patch("/:id/soft-delete", softDeleteParent);

export default parentRouter;