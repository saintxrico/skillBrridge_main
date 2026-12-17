const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getMyPortfolio,
  addSkill,
  updateSkill,
  deleteSkill,
  addProject,
  updateProject,
  deleteProject,
} = require('../controllers/portfolioController');

// All portfolio routes strictly require authentication AND jobseeker role
router.use(protect, authorize('jobseeker'));

router.get('/me', getMyPortfolio);

router.post('/skills', addSkill);
router.put('/skills/:skillId', updateSkill);
router.delete('/skills/:skillId', deleteSkill);

router.post('/projects', addProject);
router.put('/projects/:projectId', updateProject);
router.delete('/projects/:projectId', deleteProject);

module.exports = router;
