import User from "../models/user.model.js";
import Job from "../models/job.model.js";
import Payment from "../models/payment.model.js";

export const fetchUsers = async (req, res) => {
    try {
        const [jobSeeker, employers] = await Promise.all([
            User.find({ role: "jobseeker" }).sort({ createdAt: -1 }),
            User.find({ role: "employer" }).sort({ createdAt: -1 })
        ]);

        return res.status(200).json({
            success: true,
            allUsers: {
                jobSeeker,
                employers
            }
        });
    }
    catch (error) {
        return res.status(500).json({
            success: false,
            message: " Something went wrong"
        });
    }
}

//dashboard count data
// NOTE: a count of 0 is a valid answer (fresh database), so it is never treated as an error.
export const dashboardData = async (req, res) => {
    try {
        const [userData, employerData, jobData, publishedJobs, revenueAgg] = await Promise.all([
            User.countDocuments({ role: "jobseeker" }),
            User.countDocuments({ role: "employer" }),
            Job.countDocuments(),
            Job.countDocuments({ isPublished: true }),
            Payment.aggregate([
                { $match: { status: "success" } },
                { $group: { _id: null, total: { $sum: "$amount" } } }
            ])
        ]);

        return res.status(200).json({
            success: true,
            userData,
            employerData,
            jobData,
            publishedJobs,
            revenue: revenueAgg[0]?.total || 0
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Something went wrong"
        });
    }
}

// every job on the platform (admin only)
export const fetchAllJobs = async (req, res) => {
    try {
        const jobs = await Job.find().sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            jobs
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Something went wrong"
        });
    }
}

// M-Pesa payments (admin only)
export const fetchPayments = async (req, res) => {
    try {
        const payments = await Payment.find()
            .sort({ createdAt: -1 })
            .limit(200)
            .populate("employer", "fullname email")
            .populate("jobId", "jobTitle");

        return res.status(200).json({
            success: true,
            payments
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Something went wrong"
        });
    }
}
