# MockMantra — Exam Preparation App

Mock tests & previous-year papers for **JEE Main, JEE Advanced, NEET, RRB ALP,
RRB NTPC, RRB JE, RRB Group D, SSC CGL, SSC CHSL, SSC GD, SSC MTS, IBPS PO,
IBPS Clerk, SBI PO, SBI Clerk, RBI Assistant** — 16 sub-exams, 40 full-length
tests each (20 Previous Year Papers + 20 New Mock Tests), bilingual
Hindi + English, with test analysis, revision, adaptive practice and a
pass plans (₹9/day, ₹29/week, ₹49/month, ₹99/3 months).

> **You own this code.** It is a standalone project: run it locally, deploy it
> to your own hosting, and publish it to the Play Store. No MockMantra data
> lives anywhere except your own server/database.

## Quick start (local)

```bash
npm run install:all   # install server + client dependencies
npm run dev            # starts backend on :5000 and frontend on :5173
```

Open http://localhost:5173. The demo flow: enter a mobile number → the
6-digit OTP is **shown on screen** (demo mode) → fill name, email and target
exam → activate the demo pass → dashboard with all tests.

Production single-server mode:

```bash
npm run build          # builds the frontend into client/dist
npm start              # serves API + frontend on :5000
```

## Project layout

```
mockmantra/
├── README.md                 # this file
├── .env.example              # copy to server/.env and fill real keys
├── package.json              # root scripts (dev / build / start)
├── server/
│   ├── package.json          # express + cors (Node 22+ built-in node:sqlite)
│   ├── src/
│   │   ├── index.js          # entry: env, gzip, API mount, static frontend
│   │   ├── db.js             # SQLite schema (users, otps, sessions, passes, attempts, bookmarks, mistake_reasons)
│   │   ├── exams.js          # 16 sub-exams: subjects, counts, durations, marking
│   │   ├── generator.js      # deterministic PYQ-pattern practice-question generator
│   │   ├── questions.js      # paper building (real PYQ first + generated practice), quizzes, grading
│   │   ├── routes.js         # all API routes (see server/API.md)
│   │   ├── sms.js            # OTP SMS hook (MSG91 / Twilio / demo)
│   │   └── payments.js       # Razorpay hook (orders + signature verify / demo)
│   ├── data/
│   │   ├── real-pyq.json     # verified real PYQs (merged from pyq-*.json)
│   │   ├── pyq-jee-neet.json / pyq-railways.json / pyq-ssc.json / pyq-banking.json
│   │   └── mockmantra.db     # created on first run (gitignored)
│   ├── scripts/merge-pyq.js  # validate + dedupe + merge research files into real-pyq.json
│   └── API.md                # full API contract
└── client/                   # Vite + React frontend
    ├── src/                  # App.jsx, api.js, styles.css, views/*, public/owl.svg
    └── vite.config.js        # dev proxy /api -> localhost:5000
```

## How the question bank works

- **Practice questions are generated, not stored.** A seeded deterministic
  generator (`server/src/generator.js`) produces PYQ-pattern questions per
  subject/topic — percentages, profit & loss, series, coding, synonyms, SI/CI,
  kinematics, mole concept, and more — with original wording, original numbers
  and original options, bilingual (Hindi + English) with fresh solutions.
  Because generation is seeded, the same test always rebuilds the same
  questions, so the server can grade without storing ~62,000 questions.
  Total served: 16 exams × 40 tests × full-length counts = **62,040 questions**.
- **Real PYQs are stored** in `server/data/real-pyq.json` (verified questions
  from official exam papers, labelled with exam/year/shift and source
  "Official paper"). Each PYQ paper opens with the verified real questions
  (rotated across the 20 papers) and the rest are clearly labelled practice.
- **Never presented as real:** generated questions always carry
  `kind: "practice"`. Only verified items carry `kind: "pyq"`.

## Originality policy

- Every practice question is **freshly written for MockMantra** — original
  wording, original numbers and options. Nothing is copied or lightly
  paraphrased from Testbook, Adda247, any other app/site, or any book.
- Real PYQs come **only from official exam papers** (NTA / RRB / SSC / IBPS /
  SBI papers). Each one is labelled with exam, year, shift and source
  "Official paper". We never copy another app's formatted content.
  - One honest exception: **IBPS, SBI and RBI publish no past question
    papers at all.** The only official question material they release is the
    sample/illustrative questions in their own "Information Handout /
    Acquaint Yourself" booklets (each booklet itself says the questions are
    illustrative, not exhaustive). Our banking "PYQs" are those official
    handout questions, labelled with the handout's exam/year — they are the
    closest official material that exists, not questions from a past paper.
    (The RBI handout is verified from a verbatim reproduction of the official
    RBI document; see the sourceUrl on each item.)
- Every solution/explanation is **written fresh in our own words**, in Hindi
  and English.
- If you add questions later, keep to the same rule: write them yourself, or
  take them only from an official paper and label them as such.

## Features

- **Exams:** 16 sub-exams with real patterns (ALP 75 q/60 min, NTPC 100/90,
  JEE Main 75/180, NEET 180/720 marks, Banking 100/60, etc.) and real
  negative marking (ALP/NTPC −1/3, SSC −0.5, Banking −0.25, JEE/NEET −1).
- **Flow:** mobile → 6-digit OTP → profile (name, email, target exam) →
  pass plans (₹9/day, ₹29/week, ₹49/month, ₹99/3 months) → dashboard. Tests stay locked without login + profile +
  active pass.
- **Login session (30 months):** once logged in with OTP, the user stays
  logged in for **30 months** (sliding expiry — every use extends it to a
  full 30 months; only an explicit Logout ends it). The pass is
  separate and lasts 24 hours: when it expires, the app shows ONLY the
  payment step — the user is never asked to log in / enter OTP again, and
  while the pass is active the payment screen never appears.
- **Test screen:** timer, question palette, mark-for-review, bilingual toggle.
- **Analysis:** score, accuracy, subject-wise breakdown, per-question
  solutions, rank + percentile per test.
- **Revision mode:** re-attempt only the questions you got wrong.
- **Bookmarks:** save any question with its solution for later revision.
- **Topic-wise practice:** 15-question quizzes per subject.
- **Progress screen:** score/accuracy trend, weakest subjects, per-exam stats.
- **Daily Quiz:** 10 fresh questions every day + streak counter.
- **Adaptive weak-topic engine:** after each test the app builds a 15-question
  practice set from *only* your weakest topics, plus a 7-day improvement plan
  that updates after every attempt.
- **Mistake-reason analysis:** tag each wrong answer — Concept nahi aata /
  Silly mistake / Time khatam / Guess — and see your mistake pattern over
  time (not just a score).
- **PYQ topic-weightage map:** per sub-exam, which topics appear most in the
  sourced real PYQs, so you know where to focus.
- **Dark + light mode** (toggle, saved preference, follows system setting)
  with smooth animations; **low-data mode** (hides illustrations, caches an
  opened test locally, retries submission when back online).

## Demo vs real — what to plug in

| Feature | Now (demo) | To go live |
|---|---|---|
| OTP | Code shown on screen (`DEMO_OTP=true`) | Set `DEMO_OTP=false` + `MSG91_AUTH_KEY` (+ `MSG91_TEMPLATE_ID`) or Twilio keys in `server/.env`. See `server/src/sms.js`. |
| pass | Activates instantly (`method: "demo"`) | Set `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET`. The frontend then opens Razorpay Checkout with a real order; the server verifies the payment signature. See `server/src/payments.js`. |
| Data | SQLite file `server/data/mockmantra.db` | Same file works in production; back it up. For heavy traffic, move to Postgres (the queries are plain SQL). |

**Never commit real keys.** Copy `.env.example` to `server/.env` and keep it
out of git (it is gitignored).

## Deploy

### Option A — Vercel (frontend) + Render/Railway (backend)
1. Push this folder to a Git repo.
2. **Backend:** create a Web Service on Render/Railway from `server/` —
   build: `npm install`, start: `npm start`, set `PORT` (provided by the
   host) and your env vars. Note: the SQLite file lives on the server disk;
   on Render use a persistent disk, or switch the DB path via `DB_PATH`.
3. **Frontend:** import the repo into Vercel, root directory `client/` —
   build: `npm run build`, output: `dist`. Set `VITE_API_URL` to your backend
   URL (e.g. `https://mockmantra-api.onrender.com`). If you serve the
   frontend from the same server instead (`npm run build && npm start`),
   no `VITE_API_URL` is needed.

### Option B — single server (VPS)
```bash
npm run install:all && npm run build
PORT=5000 npm start   # serves API + frontend together
```
Put Nginx/Caddy in front for HTTPS.

### Play Store (Android)
Two routes:
- **TWA (fastest):** deploy the web app with HTTPS, then use Bubblewrap
  (`npx @bubblewrap/cli`) to wrap it into an Android app and upload the AAB
  to Play Console. Needs a Play developer account (one-time $25).
- **Capacitor (full native):** `npm i @capacitor/core @capacitor/cli`,
  `npx cap init MockMantra com.mockmantra.app`, `npx cap add android`,
  then build the APK/AAB from Android Studio. Capacitor also gives you
  push notifications and native OTP auto-read later.

## Adding more real PYQs

1. Take questions **only from official papers** (NTA/RRB/SSC/IBPS/SBI).
2. Add them to `server/data/pyq-<group>.json` in the schema used there
   (exam, year, shift, source `"Official paper"`, sourceUrl, subject, topic,
   questionEn/Hi, optionsEn/Hi ×4, answer 0–3, solutionEn/Hi in your own words).
3. Run `node server/scripts/merge-pyq.js` (validates + dedupes) and restart
   the server. PYQ papers automatically pick the new questions up.

## Tests / verification

- Backend API smoke test: start the server, then run the flow
  request-otp → verify-otp → profile → pass/activate → GET a test → submit →
  analysis (see `server/API.md` for exact shapes).
- Frontend build check: `cd client && npm run build`.
- The generator is deterministic: rebuilding the same test id twice returns
  identical questions (the server relies on this for grading).

## Costs to run (rough, India, 2026)

Play Store one-time ~₹2,100 · Domain ~₹800/year · Hosting free tier to start
(Render/Railway/Vercel) · Razorpay ~2% per payment · SMS ~₹0.15–0.25 per OTP.
