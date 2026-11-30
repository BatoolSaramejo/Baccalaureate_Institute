import { Router } from "express";
import { getAllUsers } from "../controllers/userController.js"; // حسب أسماء مجلداتك
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/roleMiddleware.js";

const userRouter = Router();

userRouter.route("/").get(authMiddleware, authorizeRoles("admin"), getAllUsers);

export default userRouter;