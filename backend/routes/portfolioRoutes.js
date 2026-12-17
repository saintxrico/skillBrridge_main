const express = require('express');
const Skill = require('../models/Skill');
const Project = require('../models/Project');
const { protect, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// All portfolio routes require authentication + job_seeker role
router.use(protect, authorizeRoles('job_seeker'));

// ---- SKILLS CRUD ----
router.get('/skills', async (req, res) => {
  const skills = await Skill.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json(skills);
});

router.post('/skills', async (req, res) => {
  const { name, level } = req.body;
  if (!name?.trim()) return res.status(400).json({ message: 'Skill name is required.' });
  const skill = await Skill.create({ user: req.user._id, name: name.trim(), level });
  res.status(201).json(skill);
});

router.put('/skills/:id', async (req, res) => {
  const skill = await Skill.findOne({ _id: req.params.id, user: req.user._id });
  if (!skill) return res.status(404).json({ message: 'Skill not found or unauthorized.' });
  if (req.body.name !== undefined) skill.name = req.body.name.trim();
  if (req.body.level !== undefined) skill.level = req.body.level;
  await skill.save();
  res.json(skill);
});

router.delete('/skills/:id', async (req, res) => {
  const deleted = await Skill.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!deleted) return res.status(404).json({ message: 'Skill not found or unauthorized.' });
  res.json({ message: 'Skill deleted.' });
});

// ---- PROJECTS CRUD ----
router.get('/projects', async (req, res) => {
  const projects = await Project.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json(projects);
});

router.post('/projects', async (req, res) => {
  const { title, description, technologies, projectLink } = req.body;
  if (!title?.trim() || !description?.trim()) {
    return res.status(400).json({ message: 'Project title and description are required.' });
  }
  const techArray = Array.isArray(technologies)
    ? technologies.map((t) => String(t).trim()).filter(Boolean)
    : String(technologies || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

  const project = await Project.create({
    user: req.user._id,
    title: title.trim(),
    description: description.trim(),
    technologies: techArray,
    projectLink: projectLink?.trim() || '',
  });
  res.status(201).json(project);
});

router.put('/projects/:id', async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
  if (!project) return res.status(404).json({ message: 'Project not found or unauthorized.' });

  if (req.body.title !== undefined) project.title = req.body.title.trim();
  if (req.body.description !== undefined) project.description = req.body.description.trim();
  if (req.body.projectLink !== undefined) project.projectLink = req.body.projectLink.trim();
  if (req.body.technologies !== undefined) {
    project.technologies = Array.isArray(req.body.technologies)
      ? req.body.technologies.map((t) => String(t).trim()).filter(Boolean)
      : String(req.body.technologies)
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
  }
  await project.save();
  res.json(project);
});

router.delete('/projects/:id', async (req, res) => {
  const deleted = await Project.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!deleted) return res.status(404).json({ message: 'Project not found or unauthorized.' });
  res.json({ message: 'Project deleted.' });
});

module.exports = router;
