import express from "express";
import cors from "cors";
import { notFound, errorHandler } from "./middlewares/Middleware.js";

import authRouter from "./routers/authRoutes.js";
import userRouter from "./routers/userRoutes.js";
import adminRouter from "./routers/adminRoutes.js";
import secretaryRouter from "./routers/secretaryRoutes.js";
import teacherRouter from "./routers/teacherRoutes.js";
import archiveRouter from "./routers/archiveRoutes.js";
import studentRouter from "./routers/studentRoutes.js";
import parentRouter from "./routers/parentRoutes.js";
import invoiceRouter from "./routers/invoiceRoutes.js";
import paymentRouter from "./routers/paymentRoutes.js";
import sectionRouter from "./routers/classSectionRoutes.js";

const app = express();

app.use(express.json());
app.use(cors());

app.get("/", (req, res) => {
  res.send("Welcome to my Application");
});

// Shared
app.use("/auth", authRouter);

// Admin only
app.use("/users", userRouter);
app.use("/admin", adminRouter);
app.use("/secretaries", secretaryRouter);
app.use("/teachers", teacherRouter);
app.use("/archive", archiveRouter);

// Secretary only
app.use("/students", studentRouter);
app.use("/parents", parentRouter);
app.use("/invoices", invoiceRouter);
app.use("/payments", paymentRouter);

app.use("/sections", sectionRouter);

app.use(notFound);
app.use(errorHandler);

export default app;