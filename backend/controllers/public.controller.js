// Endpoints anyone can call without logging in.
import Job from "../models/job.model.js";
import Contact from "../models/contact.model.js";
import { cleanString } from "../utils/validate.js";

// Jobs that have been paid for (via M-Pesa) and are still open.
export const fetchPublishedJobs = async (req, res) => {
    try {
        // A job stays visible for the whole of its deadline day.
        const startOfToday = new Date();
        startOfToday.setUTCHours(0, 0, 0, 0);

        const jobs = await Job.find({
            paymentStatus: "paid",
            isPublished: true,
            deadline: { $gte: startOfToday }
        })
            .select("jobTitle companyName location employmentType jobDescription jobRequirements experience deadline createdAt")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: jobs.length,
            jobs
        });
    } catch (error) {
        console.error("Published jobs error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Something went wrong"
        });
    }
};

// Contact-us form.
export const submitContact = async (req, res) => {
    try {
        const name = cleanString(req.body?.name);
        const email = cleanString(req.body?.email);
        const phone = cleanString(req.body?.phone);
        const message = cleanString(req.body?.message);

        if (!name || !email || !phone || !message) {
            return res.status(400).json({
                success: false,
                message: "Please fill in all the fields"
            });
        }

        if (!/^\S+@\S+\.\S+$/.test(email)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address"
            });
        }

        await Contact.create({ name, email, phone, message });

        return res.status(201).json({
            success: true,
            message: "Message sent successfully"
        });
    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Some of your details are too long"
            });
        }
        console.error("Contact form error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Something went wrong"
        });
    }
};
