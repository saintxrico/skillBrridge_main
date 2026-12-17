require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const email = process.env.ADMIN_EMAIL || 'admin.instructor@skillbridge.test';
    const existing = await User.findOne({ email });

    if (existing) {
      console.log(`Admin already exists: ${email}`);
    } else {
      await User.create({
        name: process.env.ADMIN_NAME || 'SkillBridge Instructor Admin',
        email,
        password: process.env.ADMIN_PASSWORD || 'ChangeMeStrong!2026',
        role: 'admin',
      });
      console.log(`Dedicated instructor admin created: ${email}`);
    }
    process.exit(0);
  } catch (err) {
    console.error('Seed Error:', err.message);
    process.exit(1);
  }
};

seedAdmin();
