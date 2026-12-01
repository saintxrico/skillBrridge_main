import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import AuthLoader from "./AuthLoader";

/**
 * Guards a group of routes.
 *
 * Usage (as a layout route):
 *   <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
 *       <Route path="/admin" element={<AdminLayout />}> ... </Route>
 *   </Route>
 *
 * 1. Auth check not finished  -> spinner (no redirect, no content)
 * 2. Not logged in            -> /login
 * 3. Logged in, wrong role    -> /unauthorized
 * 4. Logged in, correct role  -> render the nested routes
 */
const ProtectedRoute = ({ allowedRoles = [], children }) => {
    const { isLoggedIn, user, isInitialized } = useSelector((state) => state.auth);
    const location = useLocation();

    if (!isInitialized) {
        return <AuthLoader />;
    }

    if (!isLoggedIn || !user) {
        return <Navigate to="/login" replace state={{ from: location }} />;
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
        return <Navigate to="/unauthorized" replace />;
    }

    return children ?? <Outlet />;
};

export default ProtectedRoute;
