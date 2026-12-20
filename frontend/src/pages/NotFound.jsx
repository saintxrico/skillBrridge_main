import { Link } from "react-router-dom";

const NotFound = () => (
    <div className="container text-center my-5 py-5">
        <h1 className="display-4 fw-bold text-primary">404</h1>
        <h3 className="mb-3">Page not found</h3>
        <p className="text-muted mb-4">
            The page you are looking for does not exist.
        </p>
        <Link to="/" className="btn btn-primary">
            Back to home
        </Link>
    </div>
);

export default NotFound;
