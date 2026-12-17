const Portfolio = require('../models/Portfolio');

const getOrCreatePortfolio = async (userId) => {
  let portfolio = await Portfolio.findOne({ user: userId });
  if (!portfolio) {
    portfolio = await Portfolio.create({ user: userId, skills: [], projects: [] });
  }
  return portfolio;
};

// GET /api/portfolio/me
const getMyPortfolio = async (req, res) => {
  try {
    const portfolio = await getOrCreatePortfolio(req.user._id);
    res.json(portfolio);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ---- SKILLS CRUD ----
const addSkill = async (req, res) => {
  try {
    const { name, level } = req.body;
    if (!name) return res.status(400).json({ message: 'Skill name is required' });

    const portfolio = await getOrCreatePortfolio(req.user._id);
    portfolio.skills.push({ name, level: level || 'Intermediate' });
    await portfolio.save();
    res.status(201).json(portfolio.skills);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateSkill = async (req, res) => {
  try {
    const portfolio = await Portfolio.findOne({ user: req.user._id });
    if (!portfolio) return res.status(404).json({ message: 'Portfolio not found' });

    const skill = portfolio.skills.id(req.params.skillId);
    if (!skill) return res.status(404).json({ message: 'Skill not found' });

    if (req.body.name !== undefined) skill.name = req.body.name;
    if (req.body.level !== undefined) skill.level = req.body.level;

    await portfolio.save();
    res.json(portfolio.skills);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteSkill = async (req, res) => {
  try {
    const portfolio = await Portfolio.findOne({ user: req.user._id });
    if (!portfolio) return res.status(404).json({ message: 'Portfolio not found' });

    const skill = portfolio.skills.id(req.params.skillId);
    if (!skill) return res.status(404).json({ message: 'Skill not found' });

    skill.deleteOne();
    await portfolio.save();
    res.json(portfolio.skills);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ---- PROJECTS CRUD ----
const addProject = async (req, res) => {
  try {
    const { title, description, technologies, projectLink } = req.body;
    if (!title || !description) {
      return res.status(400).json({ message: 'Project title and description are required' });
    }

    const techArray = Array.isArray(technologies)
      ? technologies
      : typeof technologies === 'string'
      ? technologies.split(',').map((t) => t.trim()).filter(Boolean)
      : [];

    const portfolio = await getOrCreatePortfolio(req.user._id);
    portfolio.projects.push({ title, description, technologies: techArray, projectLink: projectLink || '' });
    await portfolio.save();
    res.status(201).json(portfolio.projects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateProject = async (req, res) => {
  try {
    const portfolio = await Portfolio.findOne({ user: req.user._id });
    if (!portfolio) return res.status(404).json({ message: 'Portfolio not found' });

    const project = portfolio.projects.id(req.params.projectId);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const { title, description, technologies, projectLink } = req.body;
    if (title !== undefined) project.title = title;
    if (description !== undefined) project.description = description;
    if (projectLink !== undefined) project.projectLink = projectLink;
    if (technologies !== undefined) {
      project.technologies = Array.isArray(technologies)
        ? technologies
        : typeof technologies === 'string'
        ? technologies.split(',').map((t) => t.trim()).filter(Boolean)
        : [];
    }

    await portfolio.save();
    res.json(portfolio.projects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteProject = async (req, res) => {
  try {
    const portfolio = await Portfolio.findOne({ user: req.user._id });
    if (!portfolio) return res.status(404).json({ message: 'Portfolio not found' });

    const project = portfolio.projects.id(req.params.projectId);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    project.deleteOne();
    await portfolio.save();
    res.json(portfolio.projects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getMyPortfolio,
  addSkill,
  updateSkill,
  deleteSkill,
  addProject,
  updateProject,
  deleteProject,
};
