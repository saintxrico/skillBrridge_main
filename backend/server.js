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
import publicRoutes from "./routes/public.routes.js";

dotenv.config(); // allows us to process environment variables

// Fail fast (and loudly) if something essential is missing.
const required = ["MONGO_URL", "JWT_SECRET"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`Missing required environment variables: ${missing.join(", ")}`);
  process.exit(1);
}

//create an instance of express
const app = express();

// Render / Vercel sit behind a proxy; this makes req.ip and rate limiting correct.
app.set("trust proxy", 1);

// ---- CORS -----------------------------------------------------------------
// FRONTEND_URL can hold several comma-separated origins (no trailing slash needed).
const allowedOrigins = [
  "http://localhost:5173",
  ...(process.env.FRONTEND_URL || "").split(","),
]
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // No Origin header = server-to-server call (Daraja callback, curl, health checks).
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  }),
);

app.use(cookieParser());
app.use(express.json({ limit: "100kb" }));

const PORT = process.env.PORT || 4002;

//health check
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Backend working just fine",
  });
});

//paths
app.use("/api/v1/public", publicRoutes);
app.use("/api/v1/employer", employerRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/jobseeker", jobSeekerRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/mpesa", paymentRoutes);
app.use("/api/v1/daraja", darajaRoutes);

// Unknown API route
app.use("/api", (req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// Last-resort error handler (e.g. malformed JSON bodies)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Invalid JSON body" });
  }
  console.error("Unhandled error:", err.message);
  res.status(500).json({ success: false, message: "Something went wrong" });
});

const startServer = async () => {
  await connectDB();

  if (!process.env.DARAJA_CALLBACK_SECRET) {
    console.warn("DARAJA_CALLBACK_SECRET is not set: M-Pesa callbacks will not be authenticated.");
  }

  app.listen(PORT, () => {
    console.log(`Listening to request via PORT ${PORT}`);
  });
};

startServer();
