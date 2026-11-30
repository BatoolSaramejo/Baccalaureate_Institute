
import { Router } from "express";
import {
  createPayment,
  getAllPayments,
  softDeletePayment,
} from "../controllers/paymentController.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/roleMiddleware.js";

const paymentRouter = Router();

paymentRouter.use(authMiddleware, authorizeRoles("secretary"));

paymentRouter.route("/")
  .post(createPayment)
  .get(getAllPayments);

paymentRouter.patch("/:id/soft-delete", softDeletePayment);

export default paymentRouter;
