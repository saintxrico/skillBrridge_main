import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import cookieParser from "cookie-parser";
import { connectDB } from "./config/config.js";

import employerRoutes from "./routes/employer.routes.js";
import authRoutes from "./routes/auth.routes.js";
import jobSeekerRoutes from "./routes/jobseeker.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import paymentRoutes from "./routes/paymemt.routes.js";
import darajaRoutes from "./routes/daraja.routes.js";
import aiRoutes from "./routes/ai.routes.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4002;

const allowedOrigins = (process.env.CLIENT_URLS || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin.replace(/\/$/, ""))) {
      return callback(null, true);
    }
    return callback(new Error("Origin is not allowed by CORS"));
  },
  credentials: true
}));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.get("/api/v1/health", (req, res) => {
  res.status(200).json({ success: true, message: "SkillBridge API is running" });
});

app.use("/api/v1/employer", employerRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/jobseeker", jobSeekerRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/mpesa", paymentRoutes);
app.use("/api/v1/daraja", darajaRoutes);
app.use("/api/v1/ai", aiRoutes);

app.use((err, req, res, next) => {
  console.error("API error:", err.message);
  res.status(err.status || 500).json({
    success: false,
    message: err.status ? err.message : "Something went wrong"
  });
});

const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`SkillBridge API listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start SkillBridge API:", error.message);
    process.exit(1);
  }
};

startServer();
