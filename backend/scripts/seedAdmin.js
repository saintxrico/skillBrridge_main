// Creates (or resets) the administrator account used for instructor testing.
//
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed:admin
//
// Optional: ADMIN_NAME, ADMIN_PHONE.
// Run it against the PRODUCTION database by putting the production MONGO_URL
// in backend/.env (or in the environment) before running it.
// Safe to run repeatedly: an existing admin with the same email is updated.
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/user.model.js";

dotenv.config();

const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || "";
const fullname = process.env.ADMIN_NAME || "SkillBridge Instructor Admin";
const phone = process.env.ADMIN_PHONE || "254700000000";

if (!process.env.MONGO_URL) {
    console.error("MONGO_URL is not set.");
    process.exit(1);
}
if (!email || password.length < 8) {
    console.error("Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 8 characters.");
    process.exit(1);
}

try {
    await mongoose.connect(process.env.MONGO_URL);

    const hashed = await bcrypt.hash(password, 12);
    const existing = await User.findOne({ email });

    if (existing) {
        existing.password = hashed;
        existing.role = "admin";
        existing.fullname = fullname;
        await existing.save();
        console.log(`Updated existing account as admin: ${email}`);
    } else {
        // phone must be unique, so make sure it is not already taken
        const phoneTaken = await User.findOne({ phone });
        await User.create({
            fullname,
            email,
            phone: phoneTaken ? `254${Date.now().toString().slice(-9)}` : phone,
            location: "Nairobi",
            password: hashed,
            role: "admin"
        });
        console.log(`Created admin account: ${email}`);
    }
} catch (error) {
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
