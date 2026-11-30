
import * as paymentService from "../services/paymentService.js";

export const createPayment = async (req, res, next) => {
  try {
    const payment = await paymentService.createPayment(req.body);

    res.status(201).json({
      success: true,
      message: "Payment recorded successfully.",
      data: payment,
    });
  } catch (error) {
    next(error);
  }
};

export const getAllPayments = async (req, res, next) => {
  try {
    const payments = await paymentService.getPayments(
      req.query.invoiceId
    );

    res.status(200).json({
      success: true,
      data: payments,
    });
  } catch (error) {
    next(error);
  }
};

export const softDeletePayment = async (req, res, next) => {
  try {
    const payment = await paymentService.softDeletePayment(
      req.params.id,
      req.body.reason,
      req.user.userId
    );

    res.status(200).json({
      success: true,
      message: "Payment soft-deleted successfully.",
      data: payment,
    });
  } catch (error) {
    next(error);
  }
};
