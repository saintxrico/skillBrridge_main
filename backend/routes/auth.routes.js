import express from "express";
import {
    changeAvatar,
    checkCookie,
    getUserData,
    jobDetails,
    loginUser,
    logoutUser
} from "../controllers/auth.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";
import { loginLimiter } from "../middleware/rateLimit.middleware.js";
import upload from "../middleware/image.middleware.js";

const router = express.Router();

//login
router.post("/login", loginLimiter, loginUser);
//check cookie
router.get("/check-cookie", checkCookie);

router.get("/user-details",
    authMiddleware.verifyToken,
    getUserData);
router.post("/logout", logoutUser);
//change avatar
router.patch("/change-avatar", 
    authMiddleware.verifyToken,
    upload.single("image"),
    changeAvatar);

//fetch job details
router.get("/job-details/:id", authMiddleware.optionalAuth, jobDetails);

export default router;