import axios from "axios";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useSelector } from "react-redux";

const statusBadge = {
    success: "success",
    pending: "warning",
    failed: "danger"
};

const AdminPayments = () => {

    const backendLink = useSelector((state) => state.prod.link);

    const [payments, setPayments] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchPayments = async () => {
            try {
                const response = await axios.get(
                    `${backendLink}/api/v1/admin/payments`,
                    { withCredentials: true }
                );
                setPayments(response?.data?.payments || []);
            } catch (error) {
                toast.error(error?.response?.data?.message || "Cannot fetch payments right now");
            } finally {
                setLoading(false);
            }
        };

        fetchPayments();
    }, [backendLink]);

    const total = payments
        .filter((payment) => payment.status === "success")
        .reduce((sum, payment) => sum + payment.amount, 0);

    return (
        <div className="p-3">
            <div className="mb-4">
                <h3 className="fw-bold mb-1">M-Pesa Payments</h3>
                <p className="text-muted mb-0">
                    Job posting fees paid by employers through Safaricom Daraja.
                </p>
            </div>

            <div className="p-3 border rounded-3 mb-4 d-inline-block">
                <p className="text-muted mb-1">Total received</p>
                <h4 className="fw-bold mb-0">KES {total.toLocaleString()}</h4>
            </div>

            {loading ? (
                <div className="text-center py-5">
                    <div className="spinner-border text-primary"></div>
                </div>
            ) : payments.length === 0 ? (
                <div className="border rounded-3 p-4 text-center text-muted">
                    No payments have been made yet.
                </div>
            ) : (
                <div className="table-responsive">
                    <table className="table table-hover align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>Date</th>
                                <th>Employer</th>
                                <th>Job</th>
                                <th>Phone</th>
                                <th>Amount</th>
                                <th>Receipt</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {payments.map((payment) => (
                                <tr key={payment._id}>
                                    <td>{new Date(payment.createdAt).toLocaleString()}</td>
                                    <td>{payment.employer?.fullname || "-"}</td>
                                    <td>{payment.jobId?.jobTitle || "(deleted job)"}</td>
                                    <td>{payment.phoneNumber}</td>
                                    <td>KES {payment.amount}</td>
                                    <td>{payment.mpesaReceiptNumber || "-"}</td>
                                    <td>
                                        <span
                                            className={`badge bg-${statusBadge[payment.status]}`}
                                            title={payment.resultDescription}
                                        >
                                            {payment.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default AdminPayments;
