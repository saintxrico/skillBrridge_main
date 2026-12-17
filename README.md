# SkillBridge System Enhancement (MERN + Safaricom Daraja M-Pesa)

Complete enhancement package covering:
1. **Task 1: Frontend Protected Routes & Role-Based Access Control (RBAC)**
   - `ProtectedRoute.jsx` blocks unauthenticated users and restricts dashboards by role (`job_seeker`, `employer`, `admin`).
   - `GuestRoute.jsx` redirects already-authenticated users away from `/login` and `/register`.
   - `frontend/vercel.json` rewrites all paths to `/index.html` so manually entering a restricted URL on Vercel is properly intercepted by React Router.
2. **Task 2: Job Seeker Portfolio Management (Skills & Projects CRUD)**
   - Full MongoDB persistence tied to the authenticated `job_seeker` (`req.user._id`).
   - Backend middleware (`authorizeRoles('job_seeker')`) and ownership checks prevent employers or other job seekers from accessing or modifying another user's portfolio.
3. **Safaricom Daraja M-Pesa STK Push Integration**
   - Cached OAuth 2.0 Bearer token generation (`sandbox.safaricom.co.ke` / `api.safaricom.co.ke`).
   - STK Push initiation (`POST /api/mpesa/stkpush`) with phone normalization (`254XXXXXXXXX`).
   - Webhook callback (`POST /api/mpesa/callback`) returning `{"ResultCode": 0, "ResultDesc": "Accepted"}`.
   - Transaction status polling (`GET /api/mpesa/status/:checkoutRequestId`).
4. **Task 3: Production Deployment Ready**
   - Backend ready for Render / Railway / Fly.io.
   - Frontend ready for Vercel.
   - Includes `backend/scripts/seedAdmin.js` to create a dedicated administrator account for instructor testing.

## Quick Start
### Backend
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MongoDB Atlas URI, JWT_SECRET, and Daraja credentials
npm run seed:admin
npm run dev
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env
# Edit VITE_API_URL to your backend URL (e.g., http://localhost:5000/api)
npm run dev
```
