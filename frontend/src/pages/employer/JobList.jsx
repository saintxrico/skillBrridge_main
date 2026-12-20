
import { useCallback, useEffect, useRef, useState } from "react";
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

    // M-Pesa payment state
    const [fee, setFee] = useState(null);
    const [payTarget, setPayTarget] = useState(null); // the job being paid for
    const [phone, setPhone] = useState("");
    const [payState, setPayState] = useState("idle"); // idle | sending | waiting
    const pollTimer = useRef(null);

    // Bumping this number re-loads the job list from the database.
    const [reloadKey, setReloadKey] = useState(0);
    const fetchJobs = useCallback(() => setReloadKey((key) => key + 1), []);

    useEffect(() => {
        const loadJobs = async () => {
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

        loadJobs();
    }, [backendLink, reloadKey]);

    // The posting fee is set on the server; we only display it.
    useEffect(() => {
        axios
            .get(`${backendLink}/api/v1/mpesa/fee`, { withCredentials: true })
            .then((response) => setFee(response.data.amount))
            .catch(() => setFee(null));
    }, [backendLink]);

    // Stop polling if the employer leaves the page.
    useEffect(() => () => clearTimeout(pollTimer.current), []);

    const closePayModal = () => {
        clearTimeout(pollTimer.current);
        setPayTarget(null);
        setPayState("idle");
    };

    // Open the "enter your M-Pesa number" dialog.
    const payJob = (job) => {
        setPayTarget(job);
        setPhone(userData?.phone || "");
        setPayState("idle");
    };

    // Ask our backend how the payment is going (it checks Safaricom when needed).
    const pollPayment = (paymentId, attempt = 0) => {
        pollTimer.current = setTimeout(async () => {
            try {
                const response = await axios.get(
                    `${backendLink}/api/v1/mpesa/status/${paymentId}`,
                    { withCredentials: true }
                );
                const { payment } = response.data;

                if (payment.status === "success") {
                    toast.success(`Payment received${payment.receipt ? ` (${payment.receipt})` : ""}. Your job is now live!`);
                    closePayModal();
                    fetchJobs();
                    return;
                }

                if (payment.status === "failed") {
                    toast.error(payment.message || "The payment was not completed");
                    closePayModal();
                    fetchJobs();
                    return;
                }
            } catch {
                // network blip: keep trying until the time runs out
            }

            if (attempt >= 30) {
                toast("We have not received a confirmation yet. Refresh this page in a moment to see the result.", { icon: "⏳" });
                closePayModal();
                fetchJobs();
                return;
            }

            pollPayment(paymentId, attempt + 1);
        }, attempt === 0 ? 5000 : 4000);
    };

    const submitPayment = async (e) => {
        e.preventDefault();

        if (!phone.trim()) {
            toast.error("Enter the M-Pesa phone number to pay with");
            return;
        }

        setPayState("sending");
        try {
            const response = await axios.post(
                `${backendLink}/api/v1/mpesa/stk-push`,
                { phoneNumber: phone, jobId: payTarget._id },
                { withCredentials: true }
            );

            toast.success("Check your phone and enter your M-Pesa PIN");
            setPayState("waiting");
            fetchJobs();
            pollPayment(response.data.paymentId);
        } catch (error) {
            toast.error(error.response?.data?.message || "Something went wrong");
            setPayState("idle");
        }
    };

    const publishedJobs = jobs?.filter(
        (job) => job.paymentStatus === "paid"
    ).length || 0;

    const unpaidJobs = jobs?.filter(
        (job) => job.paymentStatus !== "paid"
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
                                                        Awaiting M-Pesa confirmation
                                                    </span>
                                                ) : (
                                                    <span className="badge bg-warning bg-opacity-10 text-warning px-3 py-2">
                                                        Pending Payment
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

                                                {job.paymentStatus !== "paid" ? (

                                                    <>
                                                        <button
                                                            className="btn btn-primary px-4 py-2 fw-semibold"
                                                            onClick={() => payJob(job)}
                                                        >
                                                            <FaMoneyBillWave className="me-2" />
                                                            {job.paymentStatus === "pending" ? "Retry Payment" : "Pay & Publish"}
                                                            <FaArrowRight className="ms-2" />
                                                        </button>

                                                        <small className="text-muted">
                                                            {fee ? `Pay KES ${fee} with M-Pesa to publish this job` : "Complete payment to publish this job"}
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

            {/* M-Pesa payment dialog */}
            {payTarget && (
                <div
                    className="modal d-block"
                    tabIndex="-1"
                    role="dialog"
                    aria-modal="true"
                    style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
                >
                    <div className="modal-dialog modal-dialog-centered">
                        <form className="modal-content" onSubmit={submitPayment}>

                            <div className="modal-header">
                                <h5 className="modal-title">Pay & Publish</h5>
                                <button
                                    type="button"
                                    className="btn-close"
                                    aria-label="Close"
                                    onClick={closePayModal}
                                ></button>
                            </div>

                            <div className="modal-body">
                                <p className="mb-1 fw-semibold">{payTarget.jobTitle}</p>
                                <p className="text-muted small">
                                    {fee ? `A posting fee of KES ${fee} is paid with M-Pesa.` : "A posting fee is paid with M-Pesa."}
                                </p>

                                {payState === "waiting" ? (
                                    <div className="text-center py-3">
                                        <div className="spinner-border text-success mb-3"></div>
                                        <p className="mb-1 fw-semibold">Waiting for your payment...</p>
                                        <p className="text-muted small mb-0">
                                            Enter your M-Pesa PIN on the prompt sent to {phone}.
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        <label htmlFor="mpesa-phone" className="form-label">
                                            M-Pesa phone number
                                        </label>
                                        <input
                                            id="mpesa-phone"
                                            type="tel"
                                            className="form-control"
                                            placeholder="e.g. 0712345678"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            disabled={payState === "sending"}
                                            autoFocus
                                        />
                                        <div className="form-text">
                                            You will receive an M-Pesa prompt on this number.
                                        </div>
                                    </>
                                )}
                            </div>

                            {payState !== "waiting" && (
                                <div className="modal-footer">
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary"
                                        onClick={closePayModal}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn btn-success"
                                        disabled={payState === "sending"}
                                    >
                                        {payState === "sending" ? "Sending prompt..." : "Send M-Pesa prompt"}
                                    </button>
                                </div>
                            )}

                        </form>
                    </div>
                </div>
            )}

        </div>
    );
};

export default JobList;
