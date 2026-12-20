import express from "express";
import {
    dashboardData,
    fetchAllJobs,
    fetchPayments,
    fetchUsers
} from "../controllers/admin.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();

// Every admin route needs a logged-in ADMIN.
router.use(authMiddleware.verifyToken, authMiddleware.authorizeRole("admin"));

//fetch users
router.get("/all-users", fetchUsers);

//dashboard data
router.get("/dashboard", dashboardData);

//all jobs
router.get("/jobs", fetchAllJobs);

//M-Pesa payments
router.get("/payments", fetchPayments);

export default router;
