import { Router } from "express";
import {
  createTeacher,
  getAllTeachers,
  getTeacher,
  updateTeacher,
  terminateTeacher,
} from "../controllers/teacherController.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/roleMiddleware.js";

const teacherRouter = Router();

// Teacher management is for the admin only
teacherRouter.use(authMiddleware, authorizeRoles("admin"));

teacherRouter.route("/").post(createTeacher).get(getAllTeachers);
teacherRouter.route("/:id").get(getTeacher).patch(updateTeacher);
teacherRouter.patch("/:id/terminate", terminateTeacher);

export default teacherRouter;