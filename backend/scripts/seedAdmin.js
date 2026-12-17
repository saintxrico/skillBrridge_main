require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function seedAdmin() {
  await mongoose.connect(process.env.MONGO_URI);
  const email = (process.env.ADMIN_EMAIL || 'admin.review@skillbridge.local').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'ChangeMeStrong!2026';
  const name = process.env.ADMIN_NAME || 'SkillBridge Admin';

  let admin = await User.findOne({ email });
  if (admin) {
    console.log(`Admin already exists: ${email}`);
  } else {
    admin = await User.create({ name, email, password, role: 'admin' });
    console.log(`Created admin account: ${email}`);
  }
  await mongoose.disconnect();
}

seedAdmin().catch((err) => {
  console.error(err);
  process.exit(1);
});
