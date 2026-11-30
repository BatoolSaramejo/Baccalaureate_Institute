import { Router } from "express";
import {
  login,
  getMe,
  changePassword,
} from "../controllers/authController.js";
import authMiddleware from "../middlewares/authMiddleware.js";

const authRouter = Router();

// Public
authRouter.route("/login").post(login);

// Any logged-in user
authRouter.get("/me", authMiddleware, getMe);
authRouter.patch("/change-password", authMiddleware, changePassword);

export default authRouter;