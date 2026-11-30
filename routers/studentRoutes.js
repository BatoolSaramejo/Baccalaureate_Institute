import { Router } from "express";
import {
  createStudent,
  getAllStudents,
  getStudent,
  updateStudent,
  softDeleteStudent,
} from "../controllers/studentController.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/roleMiddleware.js";

const studentRouter = Router();

studentRouter.use(authMiddleware, authorizeRoles("secretary"));

studentRouter.route("/").post(createStudent).get(getAllStudents);
studentRouter.route("/:id").get(getStudent).patch(updateStudent);
studentRouter.patch("/:id/soft-delete", softDeleteStudent);

export default studentRouter;