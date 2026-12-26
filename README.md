# CampusConnect AI

A placement preparation portal built with React, Vite, Express and optional MongoDB. Each student gets a private dashboard, eligibility examples, job and DSA trackers, a practice quiz, interview coaching and PDF resume review.

## Start on your Mac

Use Node.js 24 and npm. Open the repository folder in VS Code, then open Terminal → New Terminal.

```sh
npm run install:all
npm run dev
```

Open http://localhost:5173 and choose **Create account**. The API runs on http://localhost:5001/api/health. Keep both ports available. Stop both processes with Control+C. On later runs just use `npm run dev`. The install script installs dependencies in the root, client and server folders.

No credentials are needed to try it locally. Local accounts and PDF data live in server/uploads/accounts, which Git ignores. This single-process file store is for development. Without a stable JWT_SECRET you sign in again after restarting the server. Your saved work stays on disk.

## Try it in five minutes

1. Open Eligibility and set your branch, CGPA and active backlogs. The five companies use sample rules and exact branch codes, not current hiring policies.
2. Add a job and change its stage. Log a solved DSA problem. The dashboard charts show application stages and problems logged in the last seven days.
3. Submit the four-question quiz and try an interview prompt. Scores and the latest 20 interview answers stay with your account.
4. Upload a text-based PDF up to 5 MB. Preview, download, replace or review it. Local feedback checks for keywords and measurable outcomes. The percentage is a checklist score, not an employer ATS prediction.
5. The seven onboarding activities are setting a positive CGPA, uploading and reviewing a resume, logging a job and a problem, submitting a quiz and practising an interview.

## How the code works

- **client/src/main.jsx** contains the React screens. React Router selects the screen from the URL. The api helper sends requests with the session token. The save helper updates React state from the server response so charts and counts refresh.
- **server/src/server.js** loads environment variables, opens storage and starts Express.
- **server/src/app.js** checks inputs, hashes passwords with bcrypt, verifies JWTs, calculates eligibility, grades quizzes and handles uploads. Every edit includes the current record version so a stale tab cannot silently overwrite a newer edit.
- **server/src/utils/db.js** reads and writes one record per student. MongoDB uses the campus_students collection. PDFs are stored with the student record as base64. This approach suits a small project. For larger datasets move files and growing histories into separate storage.
- **server/src/review.js** extracts text from up to eight pages and 14,000 characters. The local checklist works without a key. With an API key, a separate opt-in action sends extracted text or an interview answer to OpenAI and may incur charges.

For example, submitting a solved problem calls POST /api/dsa. Express checks the token and record version, validates the title and difficulty, adds a timestamp and saves the account. React receives the updated array and redraws the chart. Reloading calls GET /api/me to restore the saved dashboard.

## Optional settings

Create server/.env with only the settings you need. Keep secrets out of Git and the client. Generate a strong JWT_SECRET locally with `openssl rand -hex 32`.

| Variable | Purpose |
| --- | --- |
| MONGO_URI | MongoDB connection string including database name. Switching storage does not migrate local accounts. |
| JWT_SECRET | Stable random signing secret. Tokens expire after 12 hours. |
| ADMIN_ID | Your account ID from Eligibility. Set on the server and restart to enable aggregate admin totals for this account. |
| OPENAI_API_KEY | Enables optional AI actions. |
| OPENAI_MODEL | Optional chat model, defaults to gpt-4o-mini. |
| CLIENT_URL | Exact frontend origin without a trailing slash, defaults to http://localhost:5173. |
| PORT | API port, defaults to 5001. |

For separate hosting set client/.env or your frontend build variable VITE_API_URL to the backend URL ending in /api. Build client with npm run build from the repository root, or npm run build inside client for Vercel. Serve client/dist with SPA fallback. Install the server dependencies and use npm start from server. Set NODE_ENV=production, MONGO_URI, a random JWT_SECRET of at least 32 characters and CLIENT_URL. Use HTTPS and restrict access to stored resumes. This student project has no email verification or password recovery.

## Checks

Run `npm test` from the root for a temporary local API test covering authentication, isolation, eligibility, conflicting edits and restart persistence. Run `npm run build` to check the frontend bundle.
