import express from "express";
import { fetchPublishedJobs, submitContact } from "../controllers/public.controller.js";
import { contactLimiter } from "../middleware/rateLimit.middleware.js";

const router = express.Router();

router.get("/jobs", fetchPublishedJobs);
router.post("/contact", contactLimiter, submitContact);

export default router;
