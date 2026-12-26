import cors from "cors";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
const demoCompanies = [
  {
    name: "TCS",
    minCgpa: 6,
    branches: ["CSE", "IT", "ECE"],
    maxBacklogs: 1,
    package: "3.6 LPA",
  },
  {
    name: "Infosys",
    minCgpa: 6.5,
    branches: ["CSE", "IT", "ECE"],
    maxBacklogs: 0,
    package: "4.2 LPA",
  },
  {
    name: "Amazon",
    minCgpa: 7.5,
    branches: ["CSE", "IT"],
    maxBacklogs: 0,
    package: "18 LPA",
  },
  {
    name: "Microsoft",
    minCgpa: 8,
    branches: ["CSE"],
    maxBacklogs: 0,
    package: "24 LPA",
  },
  {
    name: "Google",
    minCgpa: 8.5,
    branches: ["CSE"],
    maxBacklogs: 0,
    package: "28 LPA",
  },
];
import { randomUUID, randomBytes } from "node:crypto";
import { find, save, stats } from "./utils/db.js";
import { extract, feedback } from "./review.js";
const app = express();
const secret = process.env.JWT_SECRET || randomBytes(32);
if (
  process.env.NODE_ENV === "production" &&
  (process.env.JWT_SECRET || "").length < 32
)
  throw Error("Set a strong JWT_SECRET");
app.use(
  helmet(),
  cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }),
  express.json({ limit: "64kb" }),
  rateLimit({ windowMs: 900000, max: 300 }),
);
const upload = multer({
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 1 },
});
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
function check(ok, message = "Check your input", status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
function str(value, max = 100) {
  check(typeof value === "string" && value.trim() && value.length <= max);
  return value.trim();
}
const quiz = [
  ["What is 15% of 240?", ["24", "36", "48"], 1],
  ["Next number in 3, 6, 12, 24?", ["36", "42", "48"], 2],
  ["Which data structure uses FIFO?", ["Queue", "Stack", "Heap"], 0],
  ["Choose a synonym for concise.", ["Lengthy", "Brief", "Unclear"], 1],
];
const questions = [
  "TCS • Tell me about your best project.",
  "Amazon • How would you optimize a slow API endpoint?",
  "Google • Design a placement notification service.",
];
const stages = ["Applied", "OA Scheduled", "Interview", "Selected", "Rejected"];
function view(user) {
  const { passwordHash, pdf, ...data } = user;
  const { branch, cgpa, backlogs } = user.profile;
  return {
    ...data,
    admin: user._id === process.env.ADMIN_ID,
    ai: !!process.env.OPENAI_API_KEY,
    stages,
    questions,
    quiz: quiz.map(([q, a]) => [q, a]),
    companies: demoCompanies.map((c) => ({
      ...c,
      reasons: [
        !c.branches.includes(branch) && "Branch: " + c.branches.join(", "),
        cgpa < c.minCgpa && "CGPA ≥ " + c.minCgpa,
        backlogs > c.maxBacklogs && "Backlogs ≤ " + c.maxBacklogs,
      ].filter(Boolean),
    })),
  };
}
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", rateLimit({ windowMs: 600000, max: 30 }));
for (const action of ["register", "login"])
  app.post(
    "/api/auth/" + action,
    wrap(async (req, res) => {
      const { name, password } = req.body || {};
      const email = str(req.body?.email, 254).toLowerCase();
      check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Invalid email");
      check(
        typeof password === "string" &&
          password.length >= 8 &&
          Buffer.byteLength(password) <= 72,
        "Use 8–72 bytes for your password",
      );
      let user = await find({ email });
      if (action === "register") {
        check(!user, "Email already registered", 409);
        user = {
          _id: randomUUID(),
          version: 0,
          email,
          name: str(name),
          passwordHash: await bcrypt.hash(password, 12),
          profile: { branch: "CSE", cgpa: 0, backlogs: 0 },
          jobs: [],
          dsa: [],
          attempts: [],
          interviews: [],
        };
        await save(user, true);
      } else
        check(
          user && (await bcrypt.compare(password, user.passwordHash)),
          "Incorrect email or password",
          401,
        );
      res.json({
        token: jwt.sign({ sub: user._id }, secret, { expiresIn: "12h" }),
        user: view(user),
      });
    }),
  );
app.use(
  "/api",
  wrap(async (req, res, next) => {
    let id;
    try {
      id = jwt.verify(
        (req.headers.authorization || "").replace(/^Bearer /, ""),
        secret,
      ).sub;
    } catch {}
    check(id, "Please sign in", 401);
    req.student = await find({ _id: id });
    check(req.student, "Please sign in", 401);
    next();
  }),
);
app.get("/api/me", (req, res) => res.json(view(req.student)));
app.get(
  "/api/admin",
  wrap(async (req, res) => {
    check(view(req.student).admin, "Admin access required", 403);
    res.json(await stats());
  }),
);
function change(path, update, ...middleware) {
  app.post(
    "/api/" + path,
    ...middleware,
    wrap(async (req, res) => {
      const u = req.student;
      check(
        Number(req.body?.version) === u.version,
        "Refresh to load newer changes",
        409,
      );
      await update(u, req.body, req.file);
      u.version++;
      await save(u);
      res.json(view(u));
    }),
  );
}
change("profile", (u, { name, branch, cgpa, backlogs }) => {
  check(
    cgpa !== "" &&
      Number(cgpa) >= 0 &&
      Number(cgpa) <= 10 &&
      Number.isInteger(+backlogs) &&
      +backlogs >= 0 &&
      +backlogs <= 100,
  );
  u.name = str(name);
  u.profile = {
    branch: str(branch, 30).toUpperCase(),
    cgpa: +cgpa,
    backlogs: +backlogs,
  };
});
change("applications", (u, { company, role, status, id, remove }) => {
  if (remove) {
    u.jobs = u.jobs.filter((job) => job.id !== id);
    return;
  }
  check(stages.includes(status));
  if (id) {
    const job = u.jobs.find((job) => job.id === id);
    check(job);
    job.status = status;
  } else
    u.jobs.unshift({
      id: randomUUID(),
      company: str(company),
      role: str(role),
      status,
    });
});
change("dsa", (u, { title, difficulty, id }) => {
  if (id) {
    u.dsa = u.dsa.filter((item) => item.id !== id);
    return;
  }
  check(["Easy", "Medium", "Hard"].includes(difficulty));
  const problem = str(title, 160);
  check(
    !u.dsa.some((x) => x.title.toLowerCase() === problem.toLowerCase()),
    "Already logged",
  );
  u.dsa.unshift({
    id: randomUUID(),
    title: problem,
    difficulty,
    date: Date.now(),
  });
});
change("quizzes", (u, { answers }) => {
  check(
    Array.isArray(answers) &&
      answers.length === quiz.length &&
      answers.every((a) => [0, 1, 2].includes(a)),
  );
  u.attempts.unshift({
    date: Date.now(),
    score: quiz.filter((q, i) => q[2] === answers[i]).length,
  });
});
change(
  "resumes",
  async (u, b, file) => {
    check(file?.buffer.subarray(0, 5).toString() === "%PDF-", "Select a PDF");
    let content;
    try {
      content = await extract(file.buffer);
    } catch {
      check(false, "Could not read PDF");
    }
    check(content.length > 20, "Use a PDF with selectable text");
    u.pdf = file.buffer.toString("base64");
    u.resume = { name: str(file.originalname, 255), text: content };
  },
  upload.single("resume"),
);
app.get("/api/resumes", (req, res) => {
  if (!req.student.pdf) return res.sendStatus(404);
  res
    .set("Cache-Control", "no-store")
    .type("pdf")
    .send(Buffer.from(req.student.pdf, "base64"));
});
change("ai/resume-review", async (u, b) => {
  check(u.resume, "Upload your resume first");
  u.resume.review = await feedback("resume", u.resume.text, b.ai === true);
});
change("ai/interview-feedback", async (u, { question, answer, ai }) => {
  check(questions.includes(question));
  const response = str(answer, 3000);
  const review = await feedback(
    "interview answer",
    ai === true ? question + "\n" + response : response,
    ai === true,
  );
  u.interviews.unshift({ question, answer: response, review });
  u.interviews = u.interviews.slice(0, 20);
});
app.use((err, req, res, next) => {
  if (err.code === 11000)
    return res.status(409).json({ message: "Email already registered" });
  if (err instanceof multer.MulterError)
    return res.status(400).json({ message: "Upload one PDF up to 5 MB" });
  if (
    err.status === 400 ||
    err.status === 409 ||
    err.status === 401 ||
    err.status === 403 ||
    err.status === 502
  )
    return res.status(err.status).json({ message: err.message });
  res.status(500).json({ message: "Request failed. Please retry." });
});
export default app;
