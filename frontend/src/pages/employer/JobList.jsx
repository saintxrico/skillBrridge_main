
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import axios from "axios";
import toast from "react-hot-toast";
import {
    FaBriefcase,
    FaMapMarkerAlt,
    FaClock,
    FaCheckCircle,
    FaMoneyBillWave,
    FaArrowRight
} from "react-icons/fa";
import { Link } from "react-router-dom"

const JobList = () => {

    const backendLink = useSelector((state) => state.prod.link);
    const userData = useSelector((state) => state.auth.user);

    const [jobs, setJobs] = useState(null);
    const [loading, setLoading] = useState(true);
    const [phoneNumber, setPhoneNumber] = useState(userData?.phone || "");
    const [processingJobId, setProcessingJobId] = useState(null);
    const [checkingJobId, setCheckingJobId] = useState(null);

    useEffect(() => {
        if (userData?.phone) setPhoneNumber(userData.phone);
    }, [userData?.phone]);

    useEffect(() => {
        const fetchJobs = async () => {
            try {
                const response = await axios.get(
                    `${backendLink}/api/v1/employer/fetch-jobs`,
                    { withCredentials: true }
                );

                setJobs(response.data.jobs);
            }
            catch (error) {
                toast.error(
                    error.response?.data?.message || "Failed to fetch jobs"
                );
            }
            finally {
                setLoading(false);
            }
        };

        fetchJobs();
    }, [backendLink]);

    // Initiate the Daraja STK Push for an unpaid job.
    const payJob = async (jobId) => {
        if (!phoneNumber.trim()) {
            toast.error("Enter the M-Pesa phone number to receive the payment prompt.");
            return;
        }

        try {
            setProcessingJobId(jobId);
            const response = await axios.post(
                `${backendLink}/api/v1/mpesa/stk-push`,
                { phoneNumber, jobId },
                { withCredentials: true }
            );

            toast.success(response.data.message || "M-Pesa prompt sent.");
            await refreshJobs();
        } catch (error) {
            toast.error(error.response?.data?.message || "Could not initiate M-Pesa payment.");
            await refreshJobs();
        } finally {
            setProcessingJobId(null);
        }
    };

    const refreshJobs = async () => {
        try {
            const response = await axios.get(
                `${backendLink}/api/v1/employer/fetch-jobs`,
                { withCredentials: true }
            );
            setJobs(response.data.jobs);
        } catch (error) {
            toast.error(error.response?.data?.message || "Could not refresh your jobs.");
        }
    };

    const checkPayment = async (jobId) => {
        try {
            setCheckingJobId(jobId);
            const response = await axios.get(
                `${backendLink}/api/v1/mpesa/status/${jobId}`,
                { withCredentials: true }
            );

            const payment = response.data.payment;
            if (response.data.jobPaymentStatus === "paid") {
                toast.success(`Payment confirmed${payment?.mpesaReceiptNumber ? `: ${payment.mpesaReceiptNumber}` : ""}. Your job is published.`);
            } else if (payment?.status === "failed") {
                toast.error(payment.resultDescription || "Payment was not completed. You can try again.");
            } else {
                toast("Payment is still pending. Complete the prompt on your phone.");
            }

            await refreshJobs();
        } catch (error) {
            toast.error(error.response?.data?.message || "Could not check payment status.");
        } finally {
            setCheckingJobId(null);
        }
    };

    const publishedJobs = jobs?.filter(
        (job) => job.paymentStatus === "paid"
    ).length || 0;

    const unpaidJobs = jobs?.filter(
        (job) => job.paymentStatus === "unpaid" || job.paymentStatus === "pending"
    ).length || 0;

    return (
        <div className="container-fluid py-4">

            {/* Header */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                <div>
                    <h4 className="fw-bold mb-1">My Job Listings</h4>
                    <p className="text-muted mb-0">
                        Manage your job postings and publication status.
                    </p>
                </div>

                <span className="badge bg-light text-dark border px-3 py-2">
                    <FaBriefcase className="me-2" />
                    {jobs?.length || 0} Total Jobs
                </span>
            </div>

            {/* Statistics */}
            <div className="row g-3 mb-4">

                <div className="col-md-4">
                    <div className="card border-0 shadow-sm rounded-3">
                        <div className="card-body p-4">
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <p className="text-muted small mb-2">
                                        Total Jobs
                                    </p>
                                    <h3 className="fw-bold mb-0">
                                        {jobs?.length || 0}
                                    </h3>
                                </div>
                                <div className="bg-primary bg-opacity-10 text-primary rounded-3 p-3">
                                    <FaBriefcase size={22} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="col-md-4">
                    <div className="card border-0 shadow-sm rounded-3">
                        <div className="card-body p-4">
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <p className="text-muted small mb-2">
                                        Published Jobs
                                    </p>
                                    <h3 className="fw-bold text-success mb-0">
                                        {publishedJobs}
                                    </h3>
                                </div>
                                <div className="bg-success bg-opacity-10 text-success rounded-3 p-3">
                                    <FaCheckCircle size={22} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="col-md-4">
                    <div className="card border-0 shadow-sm rounded-3">
                        <div className="card-body p-4">
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <p className="text-muted small mb-2">
                                        Pending Payments
                                    </p>
                                    <h3 className="fw-bold text-warning mb-0">
                                        {unpaidJobs}
                                    </h3>
                                </div>
                                <div className="bg-warning bg-opacity-10 text-warning rounded-3 p-3">
                                    <FaMoneyBillWave size={22} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

            </div>

            {/* M-Pesa number used for STK Push */}
            <div className="card border-0 shadow-sm rounded-3 mb-4">
                <div className="card-body">
                    <label htmlFor="mpesaPhone" className="form-label fw-semibold">
                        M-Pesa phone number
                    </label>
                    <input
                        id="mpesaPhone"
                        type="tel"
                        className="form-control"
                        placeholder="0712345678 or 254712345678"
                        value={phoneNumber}
                        onChange={(event) => setPhoneNumber(event.target.value)}
                        autoComplete="tel"
                    />
                    <small className="text-muted">
                        The STK Push prompt will be sent to this number. You can use your registered number or another Kenyan M-Pesa number.
                    </small>
                </div>
            </div>

            {/* Job Listings */}
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Your Postings</h5>
                <small className="text-muted">
                    Manage and publish your jobs
                </small>
            </div>

            {loading ? (

                <div className="text-center py-5">
                    <div className="spinner-border text-primary"></div>
                    <p className="text-muted mt-3">Loading your jobs...</p>
                </div>

            ) : jobs?.length === 0 ? (

                <div className="card border-0 shadow-sm rounded-3">
                    <div className="card-body text-center py-5">
                        <FaBriefcase size={40} className="text-muted mb-3" />
                        <h5 className="fw-bold">No jobs posted yet</h5>
                        <p className="text-muted mb-0">
                            Your job postings will appear here once you create them.
                        </p>
                    </div>
                </div>

            ) : (

                <div className="row g-3">

                    {jobs?.map((job) => (

                        <div className="col-12" key={job._id}>

                            <div className="card border-0 shadow-sm rounded-3">

                                <div className="card-body p-4">

                                    <div className="row align-items-center g-3">

                                        {/* Job Information */}
                                        <div className="col-lg-8">

                                            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">

                                                <h5 className="fw-bold mb-0">
                                                    {job.jobTitle}
                                                </h5>

                                                {job.paymentStatus === "paid" ? (
                                                    <span className="badge bg-success bg-opacity-10 text-success px-3 py-2">
                                                        <FaCheckCircle className="me-1" />
                                                        Published
                                                    </span>
                                                ) : job.paymentStatus === "pending" ? (
                                                    <span className="badge bg-info bg-opacity-10 text-info px-3 py-2">
                                                        M-Pesa Payment Pending
                                                    </span>
                                                ) : (
                                                    <span className="badge bg-warning bg-opacity-10 text-warning px-3 py-2">
                                                        Awaiting Payment
                                                    </span>
                                                )}

                                            </div>

                                            <div className="d-flex flex-wrap gap-3 text-muted small mb-3">

                                                <span>
                                                    <FaMapMarkerAlt className="me-1" />
                                                    {job.location}
                                                </span>

                                                <span>
                                                    <FaClock className="me-1" />
                                                    {job.experience}
                                                </span>

                                                <span>
                                                    <FaBriefcase className="me-1" />
                                                    {job.employmentType}
                                                </span>

                                            </div>

                                            <p className="text-muted mb-0" style={{ lineHeight: "1.7" }}>
                                                {job.jobDescription?.slice(0, 150)}
                                                {job.jobDescription?.length > 150 && "..."}
                                            </p>

                                            <Link
                                                className="btn btn-primary"
                                                to={`/employer/edit-job/${job._id}`}
                                            >
                                                View Job
                                            </Link>

                                        </div>

                                        {/* Actions */}
                                        <div className="col-lg-4">

                                            <div className="d-flex flex-column align-items-lg-end gap-2">

                                                {job.paymentStatus === "unpaid" ? (
                                                    <>
                                                        <button
                                                            type="button"
                                                            className="btn btn-primary px-4 py-2 fw-semibold"
                                                            onClick={() => payJob(job._id)}
                                                            disabled={processingJobId === job._id}
                                                        >
                                                            <FaMoneyBillWave className="me-2" />
                                                            {processingJobId === job._id ? "Sending prompt..." : "Pay & Publish"}
                                                            <FaArrowRight className="ms-2" />
                                                        </button>
                                                        <small className="text-muted">
                                                            Complete the M-Pesa payment to publish this job.
                                                        </small>
                                                    </>
                                                ) : job.paymentStatus === "pending" ? (
                                                    <>
                                                        <button
                                                            type="button"
                                                            className="btn btn-outline-primary px-4 py-2 fw-semibold"
                                                            onClick={() => checkPayment(job._id)}
                                                            disabled={checkingJobId === job._id}
                                                        >
                                                            {checkingJobId === job._id ? "Checking..." : "Check Payment"}
                                                        </button>
                                                        <small className="text-muted">
                                                            Complete the STK prompt, then check the payment status.
                                                        </small>
                                                    </>
                                                ) : (
                                                    <span className="text-success fw-semibold">
                                                        <FaCheckCircle className="me-2" />
                                                        Successfully Published
                                                    </span>
                                                )}

                                            </div>

                                        </div>

                                    </div>

                                </div>

                            </div>

                        </div>

                    ))}

                </div>

            )}

        </div>
    );
};

export default JobList;