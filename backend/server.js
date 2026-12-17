require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const portfolioRoutes = require('./routes/portfolioRoutes');
const mpesaRoutes = require('./routes/mpesaRoutes');
const { protect, authorizeRoles } = require('./middleware/auth');
const User = require('./models/User');

const app = express();
app.use(express.json());
app.use(
  cors({
    origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : '*',
    credentials: true,
  })
);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'SkillBridge API' });
});

app.use('/api/auth', authRoutes);
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/mpesa', mpesaRoutes);

// Admin overview endpoint (strictly protected)
app.get('/api/admin/overview', protect, authorizeRoles('admin'), async (req, res) => {
  const users = await User.find().select('name email role createdAt').sort({ createdAt: -1 });
  res.json({ totalUsers: users.length, users });
});

// Employer dashboard endpoint (strictly protected)
app.get('/api/employer/overview', protect, authorizeRoles('employer'), async (req, res) => {
  res.json({ message: `Welcome Employer ${req.user.name}` });
});

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`SkillBridge API running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  });
