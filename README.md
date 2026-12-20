cat > README.md <<'EOF'
# SkillBridge (MERN)

Job platform with protected routes, role-based access control, job seeker portfolio management, M-Pesa (Daraja) payments and production deployment.

## What was added

| Task | Where |
|---|---|
| 1. Protected routes | `frontend/src/App.jsx` (routes wrapped in `ProtectedRoute` / `GuestRoute`), `/unauthorized` page, 404 page |
| 2. Skills & projects | `backend/models/{skill,project}.model.js`, `backend/controllers/portfolio.controller.js`, `backend/routes/jobseeker.routes.js`, `frontend/src/pages/jobseeker/Skills.jsx` |
| 3. Deployment | `frontend/vercel.json`, `render.yaml`, `.env.example` files, this guide |
| Daraja (M-Pesa) | `backend/services/daraja.service.js`, `backend/services/payment.service.js`, `backend/controllers/{payment,callback}.controller.js`, employer **Pay & Publish** in `frontend/src/pages/employer/JobList.jsx`, admin **Payments** page |

Security is enforced **on the backend** (`verifyToken` + `authorizeRole`); the frontend guards are only for user experience.
Portfolio records are always filtered by the logged-in user's id, so one job seeker can never read or change another's.

## Run locally

```bash
cd backend && cp .env.example .env     # fill in the values
npm install && npm run dev             # http://localhost:4002

cd frontend && npm install && npm run dev   # http://localhost:5173
```

Tests:
- Backend: `cd backend && TEST_MONGO_URL=mongodb://127.0.0.1:27017/skillbridge_test npm test` (needs a throw-away MongoDB; Daraja is faked).
- Frontend: `cd frontend && npm test`.

## Deploy

1. **MongoDB Atlas**: create a cluster and a database user, and allow network access from `0.0.0.0/0`. Put the connection string in `MONGO_URL`.
2. **Backend on Render**: New Web Service from this repo, Root Directory `backend`, build `npm install`, start `npm start`.
   Add every variable from `backend/.env.example` (`NODE_ENV=production`, `FRONTEND_URL=https://<your-app>.vercel.app`).
3. **Frontend on Vercel**: Root Directory `frontend`, framework Vite. No environment variables needed.
   Edit `frontend/vercel.json` so `destination` is your real Render URL. `/api/*` is proxied through Vercel, so the login cookie is first-party and works in Safari, Brave and private windows.
4. **Admin account for the instructor** (run once against the production database):
   ```bash
   cd backend
   MONGO_URL="<atlas url>" ADMIN_EMAIL="<admin email>" ADMIN_PASSWORD="<strong password>" npm run seed:admin
   ```
5. The Render free tier sleeps. Open `https://<backend>.onrender.com/api/v1/health` shortly before testing to wake it.

## Daraja (M-Pesa) setup

1. At developer.safaricom.co.ke create an app with **M-Pesa Express (STK Push)** and copy the Consumer Key and Secret.
2. Under APIs > M-Pesa Express > Simulate, copy the sandbox **Passkey** (sandbox shortcode `174379`).
3. Set `DARAJA_CALLBACK_URL=https://<backend>.onrender.com/api/v1/mpesa/callback` and a long random `DARAJA_CALLBACK_SECRET`.
4. Flow: employer posts a job (unpublished) > **Pay & Publish** > enters phone number > STK prompt > Safaricom calls the callback > amount verified, receipt stored, job published. If the callback is late, the status check asks Safaricom directly.
5. Going live needs your own PayBill/Till and Safaricom's go-live approval. Then change `DARAJA_BASE_URL`, the shortcode and the passkey (and `DARAJA_TRANSACTION_TYPE` for a Till).

Public pages only list **paid, published** jobs, so a new job appears publicly after payment.

## Test checklist

Register a job seeker and an employer > protected URLs redirect to `/login` > wrong-role URLs show the Unauthorized page > an employer calling `/api/v1/jobseeker/skills` gets 403 > a job seeker adds, edits and deletes skills and projects > data survives a refresh > the admin dashboard loads.
EOF
