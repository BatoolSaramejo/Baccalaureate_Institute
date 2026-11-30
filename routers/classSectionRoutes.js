import { Router } from "express";
import {
  createSection,
  getAllSections,
  getSection,
  updateSection,
  addStudent,
  removeStudent,
  addTeacher,
  removeTeacher,
} from "../controllers/classSectionController.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/roleMiddleware.js";

const sectionRouter = Router();

// Reading: admin + secretary. Writing: secretary only.
const canRead = authorizeRoles("admin", "secretary");
const canWrite = authorizeRoles("secretary");

sectionRouter.use(authMiddleware);

sectionRouter.get("/", canRead, getAllSections);
sectionRouter.post("/", canWrite, createSection);

sectionRouter.get("/:id", canRead, getSection);
sectionRouter.patch("/:id", canWrite, updateSection);

sectionRouter.post("/:id/students", canWrite, addStudent);
sectionRouter.delete("/:id/students/:studentId", canWrite, removeStudent);

sectionRouter.post("/:id/teachers", canWrite, addTeacher);
sectionRouter.delete("/:id/teachers/:teacherId", canWrite, removeTeacher);

export default sectionRouter;