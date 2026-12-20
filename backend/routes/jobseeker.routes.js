import express from "express";
import { createJobSeeker } from "../controllers/jobseeker.controller.js";
import {
    createProject,
    createSkill,
    deleteProject,
    deleteSkill,
    listProjects,
    listSkills,
    updateProject,
    updateSkill
} from "../controllers/portfolio.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();

//register job seeker (public)
router.post("/register", createJobSeeker);

// Everything below this line needs a logged-in JOB SEEKER.
// Employers, admins and anonymous callers are rejected here, on the server,
// no matter what the frontend shows or hides.
router.use(authMiddleware.verifyToken, authMiddleware.authorizeRole("jobseeker"));

// skills
router.get("/skills", listSkills);
router.post("/skills", createSkill);
router.put("/skills/:id", updateSkill);
router.delete("/skills/:id", deleteSkill);

// projects
router.get("/projects", listProjects);
router.post("/projects", createProject);
router.put("/projects/:id", updateProject);
router.delete("/projects/:id", deleteProject);

export default router;
