// Single source of truth for role -> dashboard mapping.
// Keys match the `role` values stored in the database (user.model.js).
export const ROLE_DASHBOARDS = {
    admin: "/admin",
    employer: "/employer",
    jobseeker: "/job-seeker",
};

// Returns the dashboard path for a role, or "/" if the role is unknown.
export const getDashboardPath = (role) => ROLE_DASHBOARDS[role] ?? "/";
