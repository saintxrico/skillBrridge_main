import express from "express";
import { generateGroqResponse } from "../controllers/ai.controller.js";

const router = express.Router();

router.post("/groq-prompt", generateGroqResponse);

export default router;
