# SkillBridge

SkillBridge is a React + Vite frontend backed by a Node.js/Express API and MongoDB. The existing job-seeker, employer, and admin workflows are retained, with two integrations added:

1. **Groq Career Assistant** – a React career assistant sends prompts to the SkillBridge Express API, which securely calls Groq Chat Completions. The Groq API key stays on the backend.
2. **Safaricom Daraja M-Pesa** – employers can request an STK Push for an unpaid job. The job is published only after the backend receives and verifies a successful Daraja callback.

## Project structure

```text
skill-Bridge-main/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── .env.example
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── pages/CareerAssistant.jsx
│   │   ├── pages/employer/
│   │   └── ...
│   └── .env.example
└── README.md
```

## Requirements

- Node.js 20 or later
- npm
- MongoDB connection string (local MongoDB or MongoDB Atlas)
- Groq API key for the Career Assistant
- Safaricom Daraja sandbox application credentials for M-Pesa testing

## 1. Configure the backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and set at least:

- `MONGO_URL`
- `JWT_SECRET`
- `GROQ_API_KEY`
- `DARAJA_CONSUMER_KEY`
- `DARAJA_CONSUMER_SECRET`
- `DARAJA_PASSKEY`
- `DARAJA_CALLBACK_URL`
- `JOB_POSTING_FEE`

The example file uses the Daraja sandbox base URL and sandbox shortcode `174379`. Replace all placeholder credentials with values from your own Safaricom Daraja developer application. Do not commit `.env` or expose these values in frontend environment variables.

### Groq configuration

Create an API key in the Groq developer console and set `GROQ_API_KEY`. The default model is `openai/gpt-oss-120b`; override it with `GROQ_MODEL` if required by your Groq account.

The backend endpoint is:

```http
POST /api/v1/ai/groq-prompt
Content-Type: application/json

{ "prompt": "Help me prepare for a data analyst interview." }
```

Successful response:

```json
{ "success": true, "response": "..." }
```

### Daraja callback URL

Daraja must be able to reach your callback URL over public HTTPS. A local URL such as `http://localhost:4002/...` will not work. During local development, expose the backend port using a secure tunnel such as ngrok, then set:

```env
DARAJA_CALLBACK_URL=https://YOUR-PUBLIC-HTTPS-HOST/api/v1/mpesa/callback
```

Keep the tunnel running while testing. Register/use the callback URL configured for your Daraja sandbox app.

### Start the backend

```bash
npm run dev
```

The backend defaults to `http://localhost:4002`. Confirm it is running:

```text
GET http://localhost:4002/api/v1/health
```

## 2. Configure the frontend

Open a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
```

For local development, `VITE_API_URL` should be:

```env
VITE_API_URL=http://localhost:4002
```

Start Vite:

```bash
npm run dev
```

Open the URL printed by Vite (normally `http://localhost:5173`).

## 3. Groq Career Assistant

Open **Career Assistant** from the public navigation or the job-seeker dashboard. Enter a career-related question and submit it. The frontend calls the SkillBridge backend; the backend calls Groq and returns the generated answer.

The API key is never sent to the browser.

## 4. M-Pesa job-posting payment flow

1. Register/login as an employer.
2. Create a job from **Post a Job**. Newly created jobs remain unpublished and unpaid.
3. Open **My Jobs** and enter the Kenyan M-Pesa phone number that should receive the STK Push.
4. Select **Pay & Publish** for an unpaid job.
5. The backend validates job ownership, reads the fee from `JOB_POSTING_FEE`, creates a pending payment record, and requests the Daraja STK Push.
6. Complete or cancel the prompt on the phone.
7. Daraja sends the result to `POST /api/v1/mpesa/callback`.
8. The backend verifies the callback amount and receipt before marking the payment successful and publishing the job.
9. Use **Check Payment** in My Jobs to refresh the status.

Payment endpoints:

```text
GET  /api/v1/daraja/test-auth
POST /api/v1/mpesa/stk-push       (employer authentication required)
GET  /api/v1/mpesa/status/:jobId  (employer authentication required)
POST /api/v1/mpesa/callback       (Daraja callback; public HTTPS URL)
```

The frontend cannot choose the posting fee. The backend reads it from `JOB_POSTING_FEE`.

## 5. Important deployment notes

- Configure `CLIENT_URLS` as a comma-separated list of exact frontend origins, without trailing slashes.
- Set `NODE_ENV=production` in production so the authentication cookie uses secure cross-site settings.
- Set the frontend `VITE_API_URL` to the deployed backend URL before building the frontend.
- Set `DARAJA_BASE_URL=https://api.safaricom.co.ke` only after Safaricom has approved and issued production credentials and the production Daraja setup is complete.
- Use a stable HTTPS callback URL in production.
- Never commit backend `.env`, Groq keys, Daraja secrets, MongoDB credentials, or JWT secrets.

## 6. Existing application functionality

The original SkillBridge pages, layouts, dashboards, authentication, employer job management, job-seeker pages, admin pages, assets, and styling have been kept in place. The integrations are added as separate routes/pages and connected to the existing employer job-listing workflow.
