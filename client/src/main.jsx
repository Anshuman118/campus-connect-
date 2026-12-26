import React from "react";
import ReactDOM from "react-dom/client";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import {
  Sun,
  CheckCircle2,
  Code2,
  FileText,
  GraduationCap,
  Moon,
  Sparkles,
  Trophy,
  Upload,
} from "lucide-react";
import "./styles.css";

ChartJS.defaults.color = "#8291a6";
ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Legend,
  Tooltip,
);

function Stat({ icon: Icon, label, value, note }) {
  return (
    <article className="card stat">
      <Icon />
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <p>{note}</p>
      </div>
    </article>
  );
}

import { useState, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
} from "react-router-dom";
const base = (
  import.meta.env.VITE_API_URL || "http://localhost:5001/api"
).replace(/\/$/, "");
async function api(route, body) {
  const form = body instanceof FormData;
  const response = await fetch(base + "/" + route, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + (sessionStorage.token || ""),
      ...(!form && body ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    if (response.status === 401 && sessionStorage.token) {
      sessionStorage.removeItem("token");
      location.reload();
    }
    throw Error(
      (await response.json().catch(() => null))?.message ||
        "Request failed (" + response.status + ")",
    );
  }
  return route === "resumes" && !body ? response.blob() : response.json();
}
function Form({ children, onSave, label, reset }) {
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = Object.fromEntries(new FormData(form));
        if ((await onSave(data)) && reset) form.reset();
      }}
    >
      {children}
      <button className="primary">{label}</button>
    </form>
  );
}
function Review({ value }) {
  return (
    value && (
      <div className="feedback">
        <b>
          {value.source} {value.score != null && value.score + "%"}
        </b>
        <p>{value.output}</p>
      </div>
    )
  );
}
function Admin() {
  const [data, set] = useState();
  useEffect(() => {
    api("admin")
      .then(set)
      .catch((e) => set({ error: e.message }));
  }, []);
  return (
    <article className="card">
      <h3>Admin overview</h3>
      {data &&
        Object.entries(data).map(([k, v]) => (
          <div className="row" key={k}>
            {k}
            <b>{v}</b>
          </div>
        ))}
    </article>
  );
}
const brand = (
  <div className="brand">
    <GraduationCap />
    <div>
      <h1>CampusConnect AI</h1>
      <p>Placement preparation portal</p>
    </div>
  </div>
);
function App() {
  const [user, set] = useState(null),
    [register, toggle] = useState(false),
    [busy, lock] = useState(false),
    [error, warn] = useState(""),
    [dark, theme] = useState(localStorage.theme === "dark");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  async function run(fn) {
    lock(true);
    warn("");
    try {
      await fn();
      return true;
    } catch (e) {
      warn(e.message);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    if (sessionStorage.token) run(async () => set(await api("me")));
  }, []);
  const message = error ? (
    <div role="alert">
      {error} <button onClick={() => warn("")}>Dismiss</button>
    </div>
  ) : busy ? (
    <div role="status">Working…</div>
  ) : null;
  if (!user)
    return (
      <section className="auth card">
        {brand}
        <h2>{register ? "Create account" : "Sign in"}</h2>
        {message}
        <fieldset disabled={busy}>
          <Form
            label={register ? "Register" : "Sign in"}
            onSave={(data) =>
              run(async () => {
                const result = await api(
                  "auth/" + (register ? "register" : "login"),
                  data,
                );
                sessionStorage.token = result.token;
                set(result.user);
              })
            }
          >
            {register && (
              <label>
                Name
                <input name="name" required maxLength="100" />
              </label>
            )}
            <label>
              Email
              <input name="email" type="email" required />
            </label>
            <label>
              Password
              <input
                type="password"
                name="password"
                required
                minLength="8"
                placeholder="At least 8 characters"
              />
            </label>
          </Form>
          <button
            onClick={() => {
              toggle(!register);
              warn("");
            }}
          >
            {register ? "Back to sign in" : "Create account"}
          </button>
        </fieldset>
      </section>
    );
  function save(path, data) {
    return run(async () => {
      if (data instanceof FormData) data.set("version", user.version);
      else data = { ...data, version: user.version };
      set(await api(path, data));
    });
  }
  const {
    profile,
    companies,
    stages,
    jobs,
    dsa,
    resume,
    attempts,
    interviews,
    quiz,
  } = user;
  const eligible = companies.filter((c) => !c.reasons.length).length;
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + i);
    return date;
  });
  const progress = [
    profile.cgpa > 0,
    resume,
    resume?.review,
    dsa.length,
    jobs.length,
    attempts.length,
    interviews.length,
  ].filter(Boolean).length;
  const links = [
    "Dashboard",
    "Eligibility",
    "Resume",
    "Jobs",
    "DSA",
    "Quiz",
    "Interviews",
    ...(user.admin ? ["Admin"] : []),
  ];
  const criteria = companies.map((c) => (
    <div className={"row " + (c.reasons.length ? "bad" : "ok")} key={c.name}>
      <b>{c.name}</b>
      <span>{c.reasons.join(" · ") || "Eligible"}</span>
    </div>
  ));
  const counts = stages.map((s) => jobs.filter((j) => j.status === s).length);
  const dashboard = (
    <>
      <div className="stats">
        <Stat
          icon={Trophy}
          label="Getting started"
          value={Math.round((progress / 7) * 100) + "%"}
          note={progress + " of 7 activities"}
        />
        <Stat
          icon={CheckCircle2}
          label="Eligible companies"
          value={eligible}
          note="Sample criteria"
        />
        <Stat
          icon={Code2}
          label="DSA solved"
          value={dsa.length}
          note="Problems logged"
        />
        <Stat
          icon={FileText}
          label="Resume"
          value={resume?.review ? "Reviewed" : resume ? "Saved" : "Pending"}
          note="PDF review"
        />
      </div>
      <div className="grid two">
        <article className="card">
          <h3>DSA activity · last 7 days</h3>
          <Bar
            options={{
              plugins: { legend: { display: false } },
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
            }}
            data={{
              labels: week.map((d) =>
                d.toLocaleDateString("en", { weekday: "short" }),
              ),
              datasets: [
                {
                  data: week.map(
                    (d) =>
                      dsa.filter(
                        (p) =>
                          new Date(p.date).toDateString() === d.toDateString(),
                      ).length,
                  ),
                  backgroundColor: "#14b8a6",
                  borderRadius: 6,
                },
              ],
            }}
          />
        </article>
        <article className="card">
          <h3>Application stages</h3>
          {jobs.length ? (
            <Doughnut
              data={{
                labels: stages,
                datasets: [
                  {
                    data: counts,
                    backgroundColor: [
                      "#14b8a6",
                      "#f97316",
                      "#7c3aed",
                      "#22c55e",
                      "#e11d48",
                    ],
                  },
                ],
              }}
            />
          ) : (
            <NavLink to="/jobs">Track your first application →</NavLink>
          )}
        </article>
      </div>
      <div className="grid three">
        <article className="card">
          <h3>Company eligibility</h3>
          {criteria}
          <NavLink to="/eligibility">Edit profile →</NavLink>
        </article>
        <article className="card">
          <h3>Resume manager</h3>
          <NavLink className="upload" to="/resume">
            <Upload />
            {resume?.name || "Upload resume PDF"}
          </NavLink>
          <Review value={resume?.review} />
        </article>
        <article className="card">
          <h3>Practice</h3>
          {[
            ["DSA", dsa.length],
            ["Jobs", jobs.length],
            ["Quiz", attempts.length],
            ["Interviews", interviews.length],
          ].map(([k, v]) => (
            <NavLink key={k} className="row" to={"/" + k.toLowerCase()}>
              {k}
              <b>{v} →</b>
            </NavLink>
          ))}
        </article>
      </div>
    </>
  );
  const eligibility = (
    <div className="grid two">
      <article className="card">
        <h3>Student profile</h3>
        <Form label="Save profile" onSave={(data) => save("profile", data)}>
          <label>
            Name
            <input name="name" defaultValue={user.name} required />
          </label>
          <label>
            Branch code
            <input name="branch" defaultValue={profile.branch} required />
          </label>
          <label>
            CGPA
            <input
              type="number"
              min="0"
              max="10"
              step=".01"
              name="cgpa"
              defaultValue={profile.cgpa}
              required
            />
          </label>
          <label>
            Active backlogs
            <input
              type="number"
              min="0"
              max="100"
              name="backlogs"
              defaultValue={profile.backlogs}
              required
            />
          </label>
        </Form>
        <small>Account ID · {user._id}</small>
      </article>
      <article className="card">
        <h3>Sample company criteria</h3>
        {criteria}
        <p>
          Practice examples only. Check actual employer requirements separately.
        </p>
      </article>
    </div>
  );
  function pdf(download) {
    run(async () => {
      const url = URL.createObjectURL(await api("resumes"));
      const a = document.createElement("a");
      a.href = url;
      if (download) a.download = resume.name.replace(/\.pdf$/i, "") + ".pdf";
      else {
        a.target = "_blank";
        a.rel = "noopener";
      }
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
  }
  const resumePage = (
    <article className="card">
      <h3>Resume manager</h3>
      <Form
        reset
        label={resume ? "Replace PDF" : "Upload PDF"}
        onSave={({ resume }) => {
          const form = new FormData();
          form.set("resume", resume);
          return save("resumes", form);
        }}
      >
        <label>
          PDF with selectable text · 5 MB max
          <input type="file" name="resume" accept="application/pdf" required />
        </label>
      </Form>
      {resume && (
        <>
          <b>{resume.name}</b>
          <div className="actions">
            <button onClick={() => pdf(false)}>Preview</button>
            <button onClick={() => pdf(true)}>Download</button>
            <button
              className="primary"
              onClick={() => save("ai/resume-review", {})}
            >
              Review locally
            </button>
            {user.ai && (
              <button onClick={() => save("ai/resume-review", { ai: true })}>
                <Sparkles size={16} /> Send extracted text to OpenAI for review
              </button>
            )}
          </div>
          <p>Reviews use the first 8 pages, up to 14,000 characters.</p>
          <Review value={resume.review} />
        </>
      )}
    </article>
  );
  function tracker(isJob) {
    const path = isJob ? "applications" : "dsa",
      list = isJob ? jobs : dsa;
    const options = (isJob ? stages : ["Easy", "Medium", "Hard"]).map((x) => (
      <option key={x}>{x}</option>
    ));
    return (
      <article className="card" key={path}>
        <h3>{isJob ? "Job applications" : "Solved problems"}</h3>
        <Form
          reset
          label={isJob ? "Add application" : "Log problem"}
          onSave={(data) => save(path, data)}
        >
          {isJob ? (
            <>
              <label>
                Company
                <input name="company" required />
              </label>
              <label>
                Role
                <input name="role" required />
              </label>
            </>
          ) : (
            <label>
              Problem title
              <input name="title" required />
            </label>
          )}
          <label>
            {isJob ? "Stage" : "Difficulty"}
            <select name={isJob ? "status" : "difficulty"}>{options}</select>
          </label>
        </Form>
        {list.map((x) => (
          <div className="row" key={x.id}>
            <b>{isJob ? x.company + " · " + x.role : x.title}</b>
            {isJob ? (
              <select
                aria-label="Change stage"
                value={x.status}
                onChange={(e) =>
                  save(path, { id: x.id, status: e.target.value })
                }
              >
                {options}
              </select>
            ) : (
              <span>
                {x.difficulty} · {new Date(x.date).toLocaleDateString()}
              </span>
            )}
            <button
              onClick={() =>
                confirm("Remove this entry?") &&
                save(path, { id: x.id, remove: true })
              }
            >
              Remove
            </button>
          </div>
        ))}
      </article>
    );
  }
  const practice = (
    <article className="card">
      <h3>Aptitude practice</h3>
      <Form
        reset
        label="Submit quiz"
        onSave={(data) =>
          save("quizzes", { answers: quiz.map((_, i) => Number(data[i])) })
        }
      >
        {quiz.map(([q, opts], i) => (
          <fieldset key={q}>
            <legend>{q}</legend>
            {opts.map((opt, j) => (
              <label key={opt}>
                <input type="radio" name={i} value={j} required /> {opt}{" "}
              </label>
            ))}
          </fieldset>
        ))}
      </Form>
      {attempts.map((a, i) => (
        <p key={a.date}>
          {i === 0 ? "Latest · " : ""}
          {new Date(a.date).toLocaleString()} · {a.score}/{quiz.length}
        </p>
      ))}
    </article>
  );
  const interview = (
    <article className="card">
      <h3>Interview practice</h3>
      <Form
        reset
        label="Get feedback"
        onSave={(data) =>
          save("ai/interview-feedback", { ...data, ai: !!data.ai })
        }
      >
        <select aria-label="Question" name="question">
          {user.questions.map((q) => (
            <option key={q}>{q}</option>
          ))}
        </select>
        <textarea
          name="answer"
          required
          maxLength="3000"
          placeholder="Your answer"
        />
        {user.ai && (
          <label>
            <input type="checkbox" name="ai" /> Send answer to OpenAI for
            feedback
          </label>
        )}
      </Form>
      {interviews.map((x, i) => (
        <section key={i}>
          <b>{x.question}</b>
          <p>{x.answer}</p>
          <Review value={x.review} />
        </section>
      ))}
    </article>
  );
  const pages = [
    dashboard,
    eligibility,
    resumePage,
    tracker(true),
    tracker(false),
    practice,
    interview,
    <Admin />,
  ];
  return (
    <main>
      <aside>
        {brand}
        {links.map((item, i) => (
          <NavLink key={item} to={i ? "/" + item.toLowerCase() : "/"}>
            {item}
          </NavLink>
        ))}
      </aside>
      <section className="workspace">
        <header>
          <div>
            <p>Welcome back</p>
            <h2>{user.name}</h2>
          </div>
          <div className="actions">
            <button aria-label="Toggle theme" onClick={() => theme(!dark)}>
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              onClick={() => {
                sessionStorage.removeItem("token");
                location.assign("/");
              }}
            >
              Sign out
            </button>
          </div>
        </header>
        {message}
        <fieldset disabled={busy}>
          <Routes>
            {links.map((item, i) => (
              <Route
                key={item}
                path={i ? "/" + item.toLowerCase() : "/"}
                element={pages[i]}
              />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </fieldset>
      </section>
    </main>
  );
}
ReactDOM.createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
