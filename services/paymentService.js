
import mongoose from "mongoose";
import Payment from "../models/Payment.js";
import Invoice from "../models/Invoice.js";
import { archiveRecord } from "./archiveService.js";
import { createError } from "../middlewares/Middleware.js";

const calculateStatus = (paid, total) => {
  if (paid === 0) return "unpaid";
  if (paid >= total) return "paid";
  return "partial";
};

const recalculateInvoice = async (invoice) => {
  const result = await Payment.aggregate([
    {
      $match: {
        invoiceId: invoice._id,
        isDeleted: false,
      },
    },
    {
      $group: {
        _id: null,
        totalPaid: { $sum: "$amount" },
      },
    },
  ]);

  const paid = result[0]?.totalPaid ?? 0;

  if (paid > invoice.totalAmount) {
    throw createError("Paid amount exceeds invoice total.", 409);
  }

  invoice.paidAmount = paid;
  invoice.remainingAmount = invoice.totalAmount - paid;
  invoice.status = calculateStatus(paid, invoice.totalAmount);

  await invoice.save();
};

export const createPayment = async (data) => {
  const { invoiceId, amount, paymentDate, notes } = data;

  if (!mongoose.isValidObjectId(invoiceId)) {
    throw createError("Valid invoiceId is required.", 400);
  }

  if (
    typeof amount !== "number" ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    throw createError("Payment amount must be greater than zero.", 400);
  }

  const date = paymentDate === undefined ? new Date() : new Date(paymentDate);

  if (Number.isNaN(date.getTime())) {
    throw createError("Invalid payment date.", 400);
  }

  // Step 1: reserve the amount atomically (fails if it exceeds the remaining)
  const invoice = await Invoice.findOneAndUpdate(
    {
      _id: invoiceId,
      isDeleted: false,
      remainingAmount: { $gte: amount },
    },
    { $inc: { paidAmount: amount, remainingAmount: -amount } },
    { new: true }
  );

  if (!invoice) {
    const exists = await Invoice.exists({ _id: invoiceId, isDeleted: false });
    throw exists
      ? createError("Payment exceeds the remaining amount.", 400)
      : createError("Invoice not found.", 404);
  }

  let payment;

  try {
    // Step 2: record the payment
    payment = await Payment.create({
      invoiceId: invoice._id,
      amount,
      paymentDate: date,
      notes,
    });

    // Step 3: update the status (last step, so a failure leaves it untouched)
    await Invoice.updateOne(
      { _id: invoice._id },
      {
        $set: {
          status: calculateStatus(invoice.paidAmount, invoice.totalAmount),
        },
      }
    );
  } catch (error) {
    // Undo: remove our payment (if created) and release the reserved amount
    if (payment) {
      await Payment.deleteOne({ _id: payment._id }).catch(() => {});
    }
    await Invoice.updateOne(
      { _id: invoice._id },
      { $inc: { paidAmount: -amount, remainingAmount: amount } }
    ).catch(() => {});

    throw error;
  }

  return payment;
};
export const getPayments = async (invoiceId) => {
  const filter = { isDeleted: false };

  if (invoiceId !== undefined) {
    if (!mongoose.isValidObjectId(invoiceId)) {
      throw createError("Invalid invoiceId.", 400);
    }

    const invoice = await Invoice.findOne({
      _id: invoiceId,
      isDeleted: false,
    });

    if (!invoice) {
      throw createError("Invoice not found.", 404);
    }

    filter.invoiceId = invoice._id;
  }

  return Payment.find(filter)
    .sort({ paymentDate: -1 })
    .populate("invoiceId");
};

export const softDeletePayment = async (id, reason, deletedBy) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid payment ID.", 400);
  }

  if (typeof reason !== "string" || !reason.trim()) {
    throw createError("Deletion reason is required.", 400);
  }

  const payment = await Payment.findOne({
    _id: id,
    isDeleted: false,
  });

  if (!payment) {
    throw createError("Payment not found.", 404);
  }

  const invoice = await Invoice.findOne({
    _id: payment.invoiceId,
    isDeleted: false,
  });

  if (!invoice) {
    throw createError("Related invoice not found.", 404);
  }

  await archiveRecord({
    originalId: payment._id,
    entityType: "payment",
    reason: reason.trim(),
    archivedData: payment.toObject(),
  });

  payment.isDeleted = true;
  payment.deletedAt = new Date();
  payment.deletedBy = deletedBy;

  await payment.save();
  await recalculateInvoice(invoice);

  return payment;
};
