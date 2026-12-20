// Job seeker portfolio: skills and projects.
//
// SECURITY MODEL
//  * The routes that use this controller run verifyToken + authorizeRole("jobseeker"),
//    so employers / admins / anonymous callers never reach it.
//  * The owner is ALWAYS taken from the session (req.user._id), never from the
//    request body or URL. Every read / update / delete filters on { user: req.user._id },
//    so one job seeker can never see or touch another job seeker's data.
//  * A record that belongs to someone else is reported as "not found" (404) so
//    nothing is leaked about its existence.
import Skill, { SKILL_LEVELS } from "../models/skill.model.js";
import Project from "../models/project.model.js";
import { cleanString, isHttpUrl, isValidId } from "../utils/validate.js";

const fail = (res, status, message) =>
    res.status(status).json({ success: false, message });

const serverError = (res, error) => {
    console.error("Portfolio error:", error.message);
    return fail(res, 500, "Something went wrong");
};

// ---------------------------------------------------------------- skills ----

const parseSkill = (body = {}) => {
    const name = cleanString(body.name);
    const level = body.level === undefined || body.level === "" ? "Intermediate" : cleanString(body.level);

    if (!name) return { error: "Skill name is required" };
    if (name.length > 60) return { error: "Skill name must be 60 characters or less" };
    if (!SKILL_LEVELS.includes(level)) return { error: `Level must be one of: ${SKILL_LEVELS.join(", ")}` };

    return { data: { name, nameKey: name.toLowerCase(), level } };
};

export const listSkills = async (req, res) => {
    try {
        const skills = await Skill.find({ user: req.user._id }).sort({ createdAt: -1 });
        return res.status(200).json({ success: true, skills });
    } catch (error) {
        return serverError(res, error);
    }
};

export const createSkill = async (req, res) => {
    try {
        const { data, error } = parseSkill(req.body);
        if (error) return fail(res, 400, error);

        const skill = await Skill.create({ ...data, user: req.user._id });
        return res.status(201).json({ success: true, message: "Skill added", skill });
    } catch (error) {
        if (error.code === 11000) return fail(res, 409, "You have already added that skill");
        return serverError(res, error);
    }
};

export const updateSkill = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) return fail(res, 404, "Skill not found");

        const { data, error } = parseSkill(req.body);
        if (error) return fail(res, 400, error);

        const skill = await Skill.findOneAndUpdate(
            { _id: req.params.id, user: req.user._id }, // ownership enforced here
            { $set: data },
            { returnDocument: "after", runValidators: true }
        );

        if (!skill) return fail(res, 404, "Skill not found");
        return res.status(200).json({ success: true, message: "Skill updated", skill });
    } catch (error) {
        if (error.code === 11000) return fail(res, 409, "You have already added that skill");
        return serverError(res, error);
    }
};

export const deleteSkill = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) return fail(res, 404, "Skill not found");

        const skill = await Skill.findOneAndDelete({ _id: req.params.id, user: req.user._id });
        if (!skill) return fail(res, 404, "Skill not found");

        return res.status(200).json({ success: true, message: "Skill deleted" });
    } catch (error) {
        return serverError(res, error);
    }
};

// -------------------------------------------------------------- projects ----

// Accepts ["React","Node"] or "React, Node" and returns a clean, de-duplicated array.
const parseTechnologies = (value) => {
    const raw = Array.isArray(value)
        ? value
        : typeof value === "string"
            ? value.split(",")
            : [];

    const seen = new Set();
    const result = [];
    for (const item of raw) {
        const tech = cleanString(item);
        if (tech && !seen.has(tech.toLowerCase())) {
            seen.add(tech.toLowerCase());
            result.push(tech);
        }
    }
    return result;
};

const parseProject = (body = {}) => {
    const title = cleanString(body.title);
    const description = cleanString(body.description);
    const technologies = parseTechnologies(body.technologies);
    const link = cleanString(body.link);

    if (!title) return { error: "Project title is required" };
    if (title.length > 120) return { error: "Project title must be 120 characters or less" };
    if (!description) return { error: "Project description is required" };
    if (description.length > 2000) return { error: "Description must be 2000 characters or less" };
    if (technologies.length === 0) return { error: "Add at least one technology used" };
    if (technologies.length > 20) return { error: "A project can list at most 20 technologies" };
    if (technologies.some((tech) => tech.length > 40)) return { error: "Each technology must be 40 characters or less" };
    if (link && !isHttpUrl(link)) return { error: "Project link must start with http:// or https://" };

    return { data: { title, description, technologies, link } };
};

export const listProjects = async (req, res) => {
    try {
        const projects = await Project.find({ user: req.user._id }).sort({ createdAt: -1 });
        return res.status(200).json({ success: true, projects });
    } catch (error) {
        return serverError(res, error);
    }
};

export const createProject = async (req, res) => {
    try {
        const { data, error } = parseProject(req.body);
        if (error) return fail(res, 400, error);

        const project = await Project.create({ ...data, user: req.user._id });
        return res.status(201).json({ success: true, message: "Project added", project });
    } catch (error) {
        return serverError(res, error);
    }
};

export const updateProject = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) return fail(res, 404, "Project not found");

        const { data, error } = parseProject(req.body);
        if (error) return fail(res, 400, error);

        const project = await Project.findOneAndUpdate(
            { _id: req.params.id, user: req.user._id }, // ownership enforced here
            { $set: data },
            { returnDocument: "after", runValidators: true }
        );

        if (!project) return fail(res, 404, "Project not found");
        return res.status(200).json({ success: true, message: "Project updated", project });
    } catch (error) {
        return serverError(res, error);
    }
};

export const deleteProject = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) return fail(res, 404, "Project not found");

        const project = await Project.findOneAndDelete({ _id: req.params.id, user: req.user._id });
        if (!project) return fail(res, 404, "Project not found");

        return res.status(200).json({ success: true, message: "Project deleted" });
    } catch (error) {
        return serverError(res, error);
    }
};
