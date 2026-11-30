
import * as invoiceService from "../services/invoiceService.js";
import { asyncHandler, createError } from "../middlewares/Middleware.js";

export const createInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.createInvoice(req.body);

  res.status(201).json({
    success: true,
    message: "Invoice created successfully.",
    data: invoice,
  });
});

export const getAllInvoices = asyncHandler(async (req, res) => {
  const invoices = await invoiceService.getInvoices(req.query);

  res.status(200).json({
    success: true,
    data: invoices,
  });
});

export const getInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.getInvoiceById(req.params.id);

  res.status(200).json({
    success: true,
    data: invoice,
  });
});

export const updateInvoice = asyncHandler(async (req, res) => {
  const allowed = ["totalAmount", "serviceType"];
  const keys = Object.keys(req.body);

  if (!keys.length || keys.some((key) => !allowed.includes(key))) {
    throw createError(
      "Only totalAmount and serviceType can be updated.",
      400
    );
  }

  const invoice = await invoiceService.updateInvoice(
    req.params.id,
    req.body
  );

  res.status(200).json({
    success: true,
    message: "Invoice updated successfully.",
    data: invoice,
  });
});

export const softDeleteInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.softDeleteInvoice(
    req.params.id,
    req.body.reason,
    req.user.userId
  );

  res.status(200).json({
    success: true,
    message: "Invoice soft-deleted successfully.",
    data: invoice,
  });
});
