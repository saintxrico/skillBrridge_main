// Shown while the initial authentication check is still running,
// so protected content is never flashed and nobody is redirected too early.
const AuthLoader = () => (
    <div
        className="d-flex justify-content-center align-items-center"
        style={{ minHeight: "60vh" }}
        role="status"
        aria-live="polite"
    >
        <div className="spinner-border text-primary" />
        <span className="visually-hidden">Checking authentication...</span>
    </div>
);

export default AuthLoader;
