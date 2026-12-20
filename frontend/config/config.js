// Where the frontend finds the backend API.
//
//  development : the local Express server.
//  production  : "" (same origin). vercel.json forwards every /api/* request to the
//                backend, which makes the login cookie a first-party cookie and avoids
//                the third-party-cookie blocking in Safari / Brave / Chrome incognito.
//
// Set VITE_API_URL to override (e.g. to talk to the backend directly).
const config = {
    development: {
        apiUrl: import.meta.env.VITE_API_URL ?? "http://localhost:4002"
    },
    production: {
        apiUrl: import.meta.env.VITE_API_URL ?? ""
    }
};

export default config;
