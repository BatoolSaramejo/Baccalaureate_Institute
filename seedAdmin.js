import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "./models/User.js";

if (!process.env.ADMIN_PASSWORD) {
  console.error("Set ADMIN_PASSWORD in .env first");
  process.exit(1);
}

const run = async () => {
  await mongoose.connect(process.env.DB_URI);

  const exists = await User.findOne({ email: "admin@test.com" });
  if (exists) {
    console.log("Admin already exists");
    return process.exit(0);
  }

  const hashed = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);

  await User.create({
    username: "admin",
    email: "admin@test.com",
    password: hashed,
    role: "admin",
  });

  console.log("Admin created: admin@test.com");
  process.exit(0);
};

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
