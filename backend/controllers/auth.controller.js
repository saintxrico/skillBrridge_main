import User from "../models/user.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Job from "../models/job.model.js";
import { AUTH_COOKIE, authCookieMaxAge, cookieOptions } from "../utils/cookie.js";
import { cleanString, isValidId } from "../utils/validate.js";

// The user fields the frontend is allowed to see (never the password hash).
const publicUser = (user) => ({
  _id: user._id,
  fullname: user.fullname,
  email: user.email,
  phone: user.phone,
  location: user.location,
  avatar: user.avatar,
  role: user.role,
});

export const loginUser = async (req, res) => {
  try {
    const email = cleanString(req.body?.email);
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    //form validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const normalizedEmail = email.toLowerCase();

    //check if user exists
    const user = await User.findOne({ email: normalizedEmail }).select(
      "+password",
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid Credentials",
      });
    }

    //check password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid Credentials",
      });
    }

    //create token
    const token = jwt.sign(
      {
        userId: user._id,
        role: user.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "2d",
      },
    );

    //create a cookie
    res.cookie(AUTH_COOKIE, token, {
      ...cookieOptions(),
      maxAge: authCookieMaxAge,
    });

    return res.status(200).json({
      success: true,
      message: `Welcome back ${user.fullname}`,
      user: user.role, // kept for backwards compatibility with the existing frontend
      userData: publicUser(user),
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

export const checkCookie = async (req, res) => {
  try {
    const cookie = req.cookies?.[AUTH_COOKIE];
    return res.status(200).json({
      message: Boolean(cookie)
    });
  }
  catch (error) {
    return res.status(500).json({
      success: false,
      message: "Something went wrong"
    });
  }
};

export const getUserData = async (req, res) => {
  try {
    const { user } = req;
    return res.status(200).json({
      success: true,
      user: publicUser(user)
    });
  }
  catch (error) {
    return res.status(500).json({
      success: false,
      message: "Something went wrong!"
    });
  }
};

export const logoutUser = async (req, res) => {
  try {
    res.clearCookie(AUTH_COOKIE, cookieOptions());
    return res.status(200).json({
      success: true,
      message: "You have been Logged Out! "
    })
  }
  catch (error) {
    return res.status(500).json({
      success: false,
      message: "Something went wrong"
    });
  }
};

export const changeAvatar = async (req, res) => {
  try {
    const { user } = req;
    const { file } = req;
    if (!file) {
      return res.status(400).json({
        success: false,
        message: "No image has been selected!"
      });
    }
    user.avatar = file.path;

    await user.save();
    return res.status(201).json({
      success: true,
      message: "Image upload success!"
    });
  }
  catch (error) {
    return res.status(500).json({
      success: false,
      message: "Something went wrong"
    });
  }
};

//fetch job details
// Published jobs are public. An unpublished job (unpaid draft) can only be
// opened by the employer who owns it, or by an admin.
export const jobDetails = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Job does not exist"
      });
    }

    const job = await Job.findById(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job does not exist"
      });
    }

    if (!job.isPublished) {
      const viewer = req.user;
      const canView =
        viewer &&
        (viewer.role === "admin" || String(job.employer) === String(viewer._id));

      if (!canView) {
        return res.status(404).json({
          success: false,
          message: "Job does not exist"
        });
      }
    }

    return res.status(200).json({
      success: true,
      jobDetails: job
    });
  }
  catch (error) {
    console.error("Job details error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Something went wrong"
    });
  }
};
