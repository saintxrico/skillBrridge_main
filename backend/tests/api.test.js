// End-to-end API tests.
//
//   TEST_MONGO_URL=mongodb://127.0.0.1:27017/skillbridge_test npm test
//
// A throw-away database is required (it is NOT cleaned up automatically except for
// the records this test creates under a random suffix). Safaricom is replaced by a
// tiny fake Daraja server, so no real money or credentials are involved.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const MONGO = process.env.TEST_MONGO_URL || "mongodb://127.0.0.1:27017/skillbridge_test";
const API_PORT = 4999;
const FAKE_PORT = 4998;
const API = `http://127.0.0.1:${API_PORT}`;
const CALLBACK_SECRET = "test-callback-secret";
const run = Date.now().toString().slice(-7);

let server;
let fakeDaraja;
const fakeState = { stkRequests: [], queryResult: null };

// ---- tiny cookie-aware client ---------------------------------------------
const client = () => {
  let cookie = "";
  const call = async (method, url, body) => {
    const res = await fetch(API + url, {
      method,
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0].endsWith("=") ? "" : set.split(";")[0];
    let json = null;
    try { json = await res.json(); } catch { /* empty body */ }
    return { status: res.status, body: json };
  };
  return {
    get: (u) => call("GET", u),
    post: (u, b) => call("POST", u, b ?? {}),
    put: (u, b) => call("PUT", u, b),
    del: (u) => call("DELETE", u),
  };
};

const register = async (kind, n) => {
  const c = client();
  const email = `${kind}${n}.${run}@test.dev`;
  const phone = `254${kind === "emp" ? 1 : 7}${run}${n}`; // 12 digits, unique per role + number
  const url = kind === "emp" ? "/api/v1/employer/register" : "/api/v1/jobseeker/register";
  const res = await c.post(url, { fullname: `${kind} ${n}`, email, phone, location: "Nairobi", password: "password123" });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const login = await c.post("/api/v1/auth/login", { email, password: "password123" });
  assert.equal(login.status, 200);
  return { c, email, phone };
};

const waitFor = async (fn, ms = 15000) => {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try { if (await fn()) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("timeout");
};

const env = {
  ...process.env,
  NODE_ENV: "test",
  PORT: String(API_PORT),
  MONGO_URL: MONGO,
  JWT_SECRET: "test-jwt-secret",
  FRONTEND_URL: "http://localhost:5173",
  DARAJA_BASE_URL: `http://127.0.0.1:${FAKE_PORT}`,
  DARAJA_CONSUMER_KEY: "key",
  DARAJA_CONSUMER_SECRET: "secret",
  DARAJA_SHORTCODE: "174379",
  DARAJA_PASSKEY: "passkey",
  DARAJA_CALLBACK_URL: `http://127.0.0.1:${API_PORT}/api/v1/mpesa/callback`,
  DARAJA_CALLBACK_SECRET: CALLBACK_SECRET,
  JOB_POSTING_FEE: "10",
  ADMIN_EMAIL: `admin.${run}@test.dev`,
  ADMIN_PASSWORD: "AdminPass123",
  ADMIN_PHONE: `2547${run}0`.slice(0, 12),
};

before(async () => {
  fakeDaraja = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (d) => (raw += d));
    req.on("end", () => {
      res.setHeader("Content-Type", "application/json");
      if (req.url.startsWith("/oauth/v1/generate")) {
        return res.end(JSON.stringify({ access_token: "fake-token", expires_in: "3599" }));
      }
      if (req.url === "/mpesa/stkpush/v1/processrequest") {
        const body = JSON.parse(raw);
        fakeState.stkRequests.push(body);
        const n = fakeState.stkRequests.length;
        return res.end(JSON.stringify({
          MerchantRequestID: `MR-${run}-${n}`,
          CheckoutRequestID: `ws_CO_${run}_${n}`,
          ResponseCode: "0",
          ResponseDescription: "Success. Request accepted for processing",
          CustomerMessage: "Success. Request accepted for processing",
        }));
      }
      if (req.url === "/mpesa/stkpushquery/v1/query") {
        if (!fakeState.queryResult) {
          res.statusCode = 500;
          return res.end(JSON.stringify({ errorCode: "500.001.1001", errorMessage: "The transaction is being processed" }));
        }
        return res.end(JSON.stringify(fakeState.queryResult));
      }
      res.statusCode = 404;
      res.end("{}");
    });
  });
  await new Promise((r) => fakeDaraja.listen(FAKE_PORT, r));

  const seed = spawnSync("node", ["scripts/seedAdmin.js"], { cwd: root, env, encoding: "utf8" });
  assert.equal(seed.status, 0, seed.stdout + seed.stderr);

  server = spawn("node", ["server.js"], { cwd: root, env, stdio: "pipe" });
  server.stderr.on("data", (d) => process.env.DEBUG_TESTS && process.stderr.write(d));
  await waitFor(async () => (await fetch(`${API}/api/v1/health`)).ok);
});

after(async () => {
  server?.kill();
  await new Promise((r) => fakeDaraja.close(r));
});

// ---------------------------------------------------------------------------

test("health check", async () => {
  const res = await client().get("/api/v1/health");
  assert.equal(res.status, 200);
});

test("unauthenticated users cannot reach protected API routes", async () => {
  const c = client();
  for (const url of ["/api/v1/jobseeker/skills", "/api/v1/jobseeker/projects", "/api/v1/admin/dashboard", "/api/v1/employer/fetch-jobs", "/api/v1/auth/user-details"]) {
    const res = await c.get(url);
    assert.equal(res.status, 401, url);
  }
  assert.equal((await c.post("/api/v1/jobseeker/skills", { name: "x" })).status, 401);
});

test("role-based access: employer and admin cannot use job seeker portfolio API", async () => {
  const { c: employer } = await register("emp", 1);
  assert.equal((await employer.get("/api/v1/jobseeker/skills")).status, 403);
  assert.equal((await employer.post("/api/v1/jobseeker/skills", { name: "Hacking" })).status, 403);
  assert.equal((await employer.post("/api/v1/jobseeker/projects", { title: "t", description: "d", technologies: "a" })).status, 403);

  const admin = client();
  assert.equal((await admin.post("/api/v1/auth/login", { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD })).status, 200);
  assert.equal((await admin.post("/api/v1/jobseeker/skills", { name: "Hacking" })).status, 403);
});

test("job seeker cannot call employer/admin APIs", async () => {
  const { c } = await register("js", 1);
  assert.equal((await c.get("/api/v1/admin/dashboard")).status, 403);
  assert.equal((await c.get("/api/v1/admin/all-users")).status, 403);
  assert.equal((await c.get("/api/v1/employer/fetch-jobs")).status, 403);
  assert.equal((await c.get("/api/v1/employer/dashboard-data")).status, 403);
  assert.equal((await c.post("/api/v1/mpesa/stk-push", { phoneNumber: "0712345678", jobId: "x" })).status, 403);
});

test("registration cannot create admins and rejects bad input", async () => {
  const c = client();
  const res = await c.post("/api/v1/jobseeker/register", { fullname: "A", email: `evil${run}@t.dev`, phone: `2547${run}9`.slice(0, 12), password: "password123", role: "admin" });
  assert.equal(res.status, 201);
  const login = await c.post("/api/v1/auth/login", { email: `evil${run}@t.dev`, password: "password123" });
  assert.equal(login.body.user, "jobseeker");
  assert.equal((await c.post("/api/v1/jobseeker/register", { fullname: { $gt: "" }, email: "x@y.z", phone: "1", password: "password123" })).status, 400);
  assert.equal((await c.post("/api/v1/auth/login", { email: { $ne: null }, password: { $ne: null } })).status, 400);
});

test("admin dashboard works (including zero counts) and lists users", async () => {
  const admin = client();
  const login = await admin.post("/api/v1/auth/login", { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
  assert.equal(login.body.userData.role, "admin");
  assert.equal(login.body.userData.password, undefined);
  const dash = await admin.get("/api/v1/admin/dashboard");
  assert.equal(dash.status, 200);
  assert.equal(typeof dash.body.jobData, "number");
  assert.equal(typeof dash.body.revenue, "number");
  assert.equal((await admin.get("/api/v1/admin/all-users")).status, 200);
  assert.equal((await admin.get("/api/v1/admin/jobs")).status, 200);
  assert.equal((await admin.get("/api/v1/admin/payments")).status, 200);
});

test("skills CRUD + ownership isolation", async () => {
  const { c: a } = await register("js", 2);
  const { c: b } = await register("js", 3);

  const created = await a.post("/api/v1/jobseeker/skills", { name: "  React  ", level: "Advanced" });
  assert.equal(created.status, 201);
  const id = created.body.skill._id;
  assert.equal(created.body.skill.name, "React");

  assert.equal((await a.post("/api/v1/jobseeker/skills", { name: "react" })).status, 409, "duplicate (case-insensitive)");
  assert.equal((await a.post("/api/v1/jobseeker/skills", { name: "" })).status, 400);
  assert.equal((await a.post("/api/v1/jobseeker/skills", { name: "X", level: "God" })).status, 400);

  assert.equal((await a.get("/api/v1/jobseeker/skills")).body.skills.length, 1);

  const upd = await a.put(`/api/v1/jobseeker/skills/${id}`, { name: "React.js", level: "Expert" });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.skill.level, "Expert");

  // B cannot see, edit or delete A's skill
  assert.equal((await b.get("/api/v1/jobseeker/skills")).body.skills.length, 0);
  assert.equal((await b.put(`/api/v1/jobseeker/skills/${id}`, { name: "Hijacked" })).status, 404);
  assert.equal((await b.del(`/api/v1/jobseeker/skills/${id}`)).status, 404);
  assert.equal((await a.get("/api/v1/jobseeker/skills")).body.skills[0].name, "React.js");

  assert.equal((await a.del(`/api/v1/jobseeker/skills/${id}`)).status, 200);
  assert.equal((await a.get("/api/v1/jobseeker/skills")).body.skills.length, 0);
  assert.equal((await a.del(`/api/v1/jobseeker/skills/not-an-id`)).status, 404);
});

test("projects CRUD + validation + ownership isolation", async () => {
  const { c: a } = await register("js", 4);
  const { c: b } = await register("js", 5);

  const good = { title: "Job System", description: "A MERN app", technologies: "React, Node.js, react", link: "https://github.com/x/y" };
  const created = await a.post("/api/v1/jobseeker/projects", good);
  assert.equal(created.status, 201);
  assert.deepEqual(created.body.project.technologies, ["React", "Node.js"], "split + de-duplicated");
  const id = created.body.project._id;

  assert.equal((await a.post("/api/v1/jobseeker/projects", { ...good, link: "javascript:alert(1)" })).status, 400);
  assert.equal((await a.post("/api/v1/jobseeker/projects", { ...good, title: "" })).status, 400);
  assert.equal((await a.post("/api/v1/jobseeker/projects", { ...good, technologies: [] })).status, 400);
  assert.equal((await a.post("/api/v1/jobseeker/projects", { title: "No link", description: "d", technologies: ["Vue"] })).status, 201, "link optional");

  const upd = await a.put(`/api/v1/jobseeker/projects/${id}`, { ...good, title: "Job System v2", technologies: ["React"] });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.project.title, "Job System v2");

  assert.equal((await b.get("/api/v1/jobseeker/projects")).body.projects.length, 0);
  assert.equal((await b.put(`/api/v1/jobseeker/projects/${id}`, good)).status, 404);
  assert.equal((await b.del(`/api/v1/jobseeker/projects/${id}`)).status, 404);

  // body "user" field must be ignored
  const sneaky = await b.post("/api/v1/jobseeker/projects", { ...good, user: created.body.project.user });
  assert.equal(sneaky.status, 201);
  assert.notEqual(sneaky.body.project.user, created.body.project.user);

  // data persists across a fresh login (i.e. a refresh)
  assert.equal((await a.get("/api/v1/jobseeker/projects")).body.projects.length, 2);
  assert.equal((await a.del(`/api/v1/jobseeker/projects/${id}`)).status, 200);
});

const postJob = async (c, title = "Backend Dev") =>
  (await c.post("/api/v1/employer/post-job", {
    jobTitle: title, location: "Nairobi", employmentType: "Full-time", jobDescription: "Build APIs",
    jobRequirements: "Node", experience: "1-2 years", deadline: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10),
  }));

const myJobs = async (c) => (await c.get("/api/v1/employer/fetch-jobs")).body.jobs;

const callbackBody = (checkoutId, { code = 0, amount = 10, receipt = "SGL1ABC23" } = {}) => ({
  Body: { stkCallback: {
    MerchantRequestID: "mr", CheckoutRequestID: checkoutId, ResultCode: code,
    ResultDesc: code === 0 ? "The service request is processed successfully." : "Request cancelled by user",
    ...(code === 0 ? { CallbackMetadata: { Item: [
      { Name: "Amount", Value: amount }, { Name: "MpesaReceiptNumber", Value: receipt },
      { Name: "PhoneNumber", Value: 254712345678 } ] } } : {}),
  } },
});

test("employers can only edit their own jobs", async () => {
  const { c: e1 } = await register("emp", 2);
  const { c: e2 } = await register("emp", 3);
  assert.equal((await postJob(e1)).status, 201);
  const [job] = await myJobs(e1);
  const body = { jobTitle: "Hacked", location: "x", jobDescription: "x", jobRequirements: "x" };
  assert.equal((await e2.put(`/api/v1/employer/update-job/${job._id}`, body)).status, 404);
  assert.equal((await e1.put(`/api/v1/employer/update-job/${job._id}`, { ...body, jobTitle: "Edited" })).status, 200);
  assert.equal((await e2.del(`/api/v1/employer/delete-job/${job._id}`)).status, 404);
});

test("unpublished jobs are hidden from the public until paid", async () => {
  const { c: emp } = await register("emp", 4);
  await postJob(emp, `Hidden ${run}`);
  const [job] = await myJobs(emp);
  const anon = client();
  assert.equal((await anon.get(`/api/v1/auth/job-details/${job._id}`)).status, 404);
  assert.equal((await emp.get(`/api/v1/auth/job-details/${job._id}`)).status, 200, "owner can view draft");
  const pub = await anon.get("/api/v1/public/jobs");
  assert.equal(pub.status, 200);
  assert.ok(!pub.body.jobs.some((j) => j._id === job._id));
});

test("M-Pesa: STK push -> callback -> job published", async () => {
  const { c: emp, phone } = await register("emp", 5);
  const { c: other } = await register("emp", 6);
  const anon = client();
  await postJob(emp, `Paid ${run}`);
  const [job] = await myJobs(emp);

  // validation happens before anything is created
  assert.equal((await emp.post("/api/v1/mpesa/stk-push", { phoneNumber: "12345", jobId: job._id })).status, 400);
  assert.equal(fakeState.stkRequests.length, 0);
  // someone else's job
  assert.equal((await other.post("/api/v1/mpesa/stk-push", { phoneNumber: "0712345678", jobId: job._id })).status, 403);

  const before = fakeState.stkRequests.length;
  const start = await emp.post("/api/v1/mpesa/stk-push", { phoneNumber: "0712 345 678", jobId: job._id, amount: 1 });
  assert.equal(start.status, 200, JSON.stringify(start.body));
  const sent = fakeState.stkRequests[before];
  assert.equal(sent.PartyA, "254712345678");
  assert.equal(sent.Amount, 10, "amount comes from the server, not the browser");
  assert.match(sent.CallBackURL, /token=test-callback-secret/);
  assert.equal(sent.BusinessShortCode, "174379");
  const expectedPw = Buffer.from(`174379passkey${sent.Timestamp}`).toString("base64");
  assert.equal(sent.Password, expectedPw);
  assert.match(sent.Timestamp, /^\d{14}$/);

  assert.equal((await myJobs(emp))[0].paymentStatus, "pending");
  // double click => no second prompt
  assert.equal((await emp.post("/api/v1/mpesa/stk-push", { phoneNumber: "0712345678", jobId: job._id })).status, 409);

  const { paymentId, checkoutRequestId } = start.body;
  assert.equal((await other.get(`/api/v1/mpesa/status/${paymentId}`)).status, 404, "other employers cannot read it");
  assert.equal((await emp.get(`/api/v1/mpesa/status/${paymentId}`)).body.payment.status, "pending");

  // forged callbacks
  assert.equal((await anon.post("/api/v1/mpesa/callback", callbackBody(checkoutRequestId))).status, 403);
  assert.equal((await anon.post(`/api/v1/mpesa/callback?token=wrong`, callbackBody(checkoutRequestId))).status, 403);
  assert.equal((await myJobs(emp))[0].isPublished, false);

  // wrong amount is refused
  const bad = await anon.post(`/api/v1/mpesa/callback?token=${CALLBACK_SECRET}`, callbackBody(checkoutRequestId, { amount: 1 }));
  assert.equal(bad.status, 200);
  assert.equal((await emp.get(`/api/v1/mpesa/status/${paymentId}`)).body.payment.status, "failed");
  assert.equal((await myJobs(emp))[0].isPublished, false);
  assert.equal((await myJobs(emp))[0].paymentStatus, "unpaid");

  // retry and succeed
  const retry = await emp.post("/api/v1/mpesa/stk-push", { phoneNumber: phone.startsWith("254") ? "0712345678" : "0712345678", jobId: job._id });
  assert.equal(retry.status, 200);
  const ok = await anon.post(`/api/v1/mpesa/callback?token=${CALLBACK_SECRET}`, callbackBody(retry.body.checkoutRequestId));
  assert.equal(ok.status, 200);
  assert.equal(ok.body.ResultCode, 0);
  // duplicate callback is harmless
  assert.equal((await anon.post(`/api/v1/mpesa/callback?token=${CALLBACK_SECRET}`, callbackBody(retry.body.checkoutRequestId))).status, 200);

  const status = await emp.get(`/api/v1/mpesa/status/${retry.body.paymentId}`);
  assert.equal(status.body.payment.status, "success");
  assert.equal(status.body.payment.receipt, "SGL1ABC23");
  assert.equal(status.body.job.isPublished, true);
  assert.equal((await myJobs(emp))[0].paymentStatus, "paid");

  // now visible to the public
  const pub = await anon.get("/api/v1/public/jobs");
  assert.ok(pub.body.jobs.some((j) => j._id === job._id));
  assert.equal((await anon.get(`/api/v1/auth/job-details/${job._id}`)).status, 200);

  // cannot pay twice
  assert.equal((await emp.post("/api/v1/mpesa/stk-push", { phoneNumber: "0712345678", jobId: job._id })).status, 409);

  // admin sees revenue + payment
  const admin = client();
  await admin.post("/api/v1/auth/login", { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
  assert.ok((await admin.get("/api/v1/admin/dashboard")).body.revenue >= 10);
  assert.ok((await admin.get("/api/v1/admin/payments")).body.payments.length >= 2);
});

test("M-Pesa: cancelled prompt releases the job", async () => {
  const { c: emp } = await register("emp", 7);
  await postJob(emp, `Cancel ${run}`);
  const [job] = await myJobs(emp);
  const start = await emp.post("/api/v1/mpesa/stk-push", { phoneNumber: "0112345678", jobId: job._id });
  assert.equal(start.status, 200);
  await client().post(`/api/v1/mpesa/callback?token=${CALLBACK_SECRET}`, callbackBody(start.body.checkoutRequestId, { code: 1032 }));
  assert.equal((await emp.get(`/api/v1/mpesa/status/${start.body.paymentId}`)).body.payment.status, "failed");
  assert.equal((await myJobs(emp))[0].paymentStatus, "unpaid");
});

test("M-Pesa: lost callback is recovered through the STK query", async () => {
  const { c: emp } = await register("emp", 8);
  await postJob(emp, `Query ${run}`);
  const [job] = await myJobs(emp);
  const start = await emp.post("/api/v1/mpesa/stk-push", { phoneNumber: "0712345678", jobId: job._id });
  assert.equal(start.status, 200);

  // make the payment look 30s old so the status endpoint asks Safaricom
  const mongoose = (await import("mongoose")).default;
  await mongoose.connect(MONGO);
  await mongoose.connection.collection("payments").updateOne(
    { checkoutRequestId: start.body.checkoutRequestId },
    { $set: { createdAt: new Date(Date.now() - 30000) } });

  fakeState.queryResult = null; // still processing
  assert.equal((await emp.get(`/api/v1/mpesa/status/${start.body.paymentId}`)).body.payment.status, "pending");

  fakeState.queryResult = { ResultCode: "0", ResultDesc: "The service request is processed successfully." };
  const done = await emp.get(`/api/v1/mpesa/status/${start.body.paymentId}`);
  await mongoose.disconnect();
  assert.equal(done.body.payment.status, "success");
  assert.equal(done.body.job.isPublished, true);
  fakeState.queryResult = null;
});

test("contact form + unknown API route", async () => {
  const c = client();
  assert.equal((await c.post("/api/v1/public/contact", { name: "A" })).status, 400);
  assert.equal((await c.post("/api/v1/public/contact", { name: "A", email: "a@b.co", phone: "0712", message: "hi" })).status, 201);
  assert.equal((await c.get("/api/v1/nope")).status, 404);
});
