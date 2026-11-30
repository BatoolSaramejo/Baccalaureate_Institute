
import { Router } from "express";
import {
  createInvoice,
  getAllInvoices,
  getInvoice,
  updateInvoice,
  softDeleteInvoice,
} from "../controllers/invoiceController.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/roleMiddleware.js";

const invoiceRouter = Router();

invoiceRouter.use(authMiddleware, authorizeRoles("secretary"));

invoiceRouter.route("/")
  .post(createInvoice)
  .get(getAllInvoices);

invoiceRouter.route("/:id")
  .get(getInvoice)
  .patch(updateInvoice);

invoiceRouter.patch("/:id/soft-delete", softDeleteInvoice);

export default invoiceRouter;
