
import mongoose from "mongoose";
import Invoice from "../models/Invoice.js";
import Payment from "../models/Payment.js";
import { archiveRecord } from "./archiveService.js";
import { createError } from "../middlewares/Middleware.js";
import Student from "../models/Student.js";

const validateId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid ID.", 400);
  }
};

const calculateStatus = (paid, total) => {
  if (paid === 0) return "unpaid";
  if (paid >= total) return "paid";
  return "partial";
};

export const createInvoice = async (data) => {
  const { studentId, parentId, totalAmount, serviceType } = data;

  validateId(studentId);

  if (
    typeof totalAmount !== "number" ||
    !Number.isFinite(totalAmount) ||
    totalAmount <= 0
  ) {
    throw createError("totalAmount must be greater than zero.", 400);
  }

  if (typeof serviceType !== "string" || !serviceType.trim()) {
    throw createError("serviceType is required.", 400);
  }

  const student = await Student.findById(studentId).select("parentId status");

  if (!student) {
    throw createError("Student not found.", 404);
  }

  if (student.status !== "active") {
    throw createError("Cannot create an invoice for an inactive student.", 409);
  }

  if (parentId !== undefined && String(parentId) !== String(student.parentId)) {
    throw createError("parentId does not match the student's parent.", 400);
  }

  return Invoice.create({
    studentId: student._id,
    parentId: student.parentId,
    totalAmount,
    paidAmount: 0,
    remainingAmount: totalAmount,
    serviceType: serviceType.trim(),
    status: "unpaid",
  });
};

export const getInvoices = async (query = {}) => {
  const filter = { isDeleted: false };

  if (query.status) {
    if (!["paid", "partial", "unpaid"].includes(query.status)) {
      throw createError("Invalid invoice status.", 400);
    }
    filter.status = query.status;
  }

  if (query.studentId) {
    validateId(query.studentId);
    filter.studentId = query.studentId;
  }

  return Invoice.find(filter)
    .sort({ createdAt: -1 })
    .populate("studentId")
    .populate("parentId");
};

export const getInvoiceById = async (id) => {
  validateId(id);

  const invoice = await Invoice.findOne({
    _id: id,
    isDeleted: false,
  })
    .populate("studentId")
    .populate("parentId");

  if (!invoice) {
    throw createError("Invoice not found.", 404);
  }

  return invoice;
};

export const updateInvoice = async (id, data) => {
  const invoice = await getInvoiceById(id);

  if (data.totalAmount !== undefined) {
    if (
      typeof data.totalAmount !== "number" ||
      !Number.isFinite(data.totalAmount) ||
      data.totalAmount <= 0
    ) {
      throw createError("totalAmount must be greater than zero.", 400);
    }

    if (data.totalAmount < invoice.paidAmount) {
      throw createError(
        "totalAmount cannot be less than the amount already paid.",
        400
      );
    }

    invoice.totalAmount = data.totalAmount;
  }

  if (data.serviceType !== undefined) {
    if (typeof data.serviceType !== "string" || !data.serviceType.trim()) {
      throw createError("serviceType cannot be empty.", 400);
    }

    invoice.serviceType = data.serviceType.trim();
  }

  invoice.remainingAmount = invoice.totalAmount - invoice.paidAmount;
  invoice.status = calculateStatus(
    invoice.paidAmount,
    invoice.totalAmount
  );

  await invoice.save();
  return invoice;
};

export const softDeleteInvoice = async (id, reason, deletedBy) => {
  const invoice = await getInvoiceById(id);

  if (typeof reason !== "string" || !reason.trim()) {
    throw createError("Deletion reason is required.", 400);
  }

  const activePayments = await Payment.exists({
    invoiceId: invoice._id,
    isDeleted: false,
  });

  if (activePayments) {
    throw createError(
      "Soft-delete the invoice's payments before deleting the invoice.",
      409
    );
  }

  await archiveRecord({
    originalId: invoice._id,
    entityType: "invoice",
    reason: reason.trim(),
    archivedData: invoice.toObject(),
  });

  invoice.isDeleted = true;
  invoice.deletedAt = new Date();
  invoice.deletedBy = deletedBy;

  await invoice.save();

  return invoice;
};
