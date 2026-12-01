import { Navigate, Outlet } from "react-router-dom";
import { useSelector } from "react-redux";
import AuthLoader from "./AuthLoader";
import { getDashboardPath } from "../utils/roles";

/**
 * Only for people who are NOT logged in (login, signup pages).
 * A logged-in user is sent straight to the dashboard that matches their role.
 */
const GuestRoute = ({ children }) => {
    const { isLoggedIn, user, isInitialized } = useSelector((state) => state.auth);

    if (!isInitialized) {
        return <AuthLoader />;
    }

    if (isLoggedIn && user) {
        return <Navigate to={getDashboardPath(user.role)} replace />;
    }

    return children ?? <Outlet />;
};

export default GuestRoute;
