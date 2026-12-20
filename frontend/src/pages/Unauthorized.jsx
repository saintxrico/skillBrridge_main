import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { getDashboardPath } from "../utils/roles";

const Unauthorized = () => {
    const user = useSelector((state) => state.auth.user);

    return (
        <div className="container text-center my-5 py-5">
            <h1 className="display-4 fw-bold text-danger">403</h1>
            <h3 className="mb-3">Unauthorized</h3>
            <p className="text-muted mb-4">
                You do not have permission to view that page.
            </p>

            {user ? (
                <Link to={getDashboardPath(user.role)} className="btn btn-primary">
                    Go to my dashboard
                </Link>
            ) : (
                <Link to="/login" className="btn btn-primary">
                    Go to login
                </Link>
            )}
        </div>
    );
};

export default Unauthorized;
