# MockMantra API contract

Base URL: `http://localhost:5000/api` in dev (Vite proxies `/api` to it).
Auth: protected endpoints need header `Authorization: Bearer <token>`.
All responses are JSON. Errors: `{ "ok": false, "error": "message" }`.

## Public

### POST /api/auth/request-otp
Body: `{ "phone": "9810262081" }` — 10-digit Indian mobile (country code optional).
Response: `{ "ok": true, "demo": true, "otp": "123456", "message": "...", "expiresInSec": 300 }`
- In DEMO mode (`DEMO_OTP=true`, default) the OTP is returned in the response and
  shown on screen. In production (`DEMO_OTP=false` + MSG91/Twilio keys) the
  response has `"demo": false` and NO `otp` field — the code goes by SMS only.

### POST /api/auth/verify-otp
Body: `{ "phone": "...", "otp": "123456" }`
Response: `{ "ok": true, "token": "...", "isNewUser": true, "user": { "id", "phone", "name", "email", "targetExam", "profileComplete" } }`
- Wrong OTP → 401 `{ "ok": false, "error": "Galat OTP..." }`. 5 wrong tries invalidate the OTP.

### GET /api/auth/session
Auth required. Response: `{ "loggedIn": true, "user": {...}, "passActive": true, "passExpiresAt": "ISO date or null", "sessionExpiresAt": "ISO date" }`
- Login session vs day pass are separate: the login session lasts **30 calendar months** and is refreshed to a full 30 months on every authenticated request (sliding expiry), so a user who keeps using the app is never asked to log in again unless they log out. The session expiry is returned as `sessionExpiresAt`.
- The pass is separate: `passActive` is true only while the pass is within its 24 hours. When it expires, the client shows ONLY the payment step — the user stays logged in and is never asked for OTP again.

### POST /api/auth/logout
Auth required. Response: `{ "ok": true }`

## Profile

### POST /api/profile
Auth required. Body: `{ "name": "Aman Singh", "email": "aman@example.com", "targetExam": "rrb-alp" }`
`targetExam` must be one of the 16 exam ids (see GET /api/exams).
Response: `{ "ok": true, "user": {...} }`

## Exams & catalogue

### GET /api/exams
Public. Response: `{ "exams": [ { "id", "name", "category", "totalQ", "durationMin", "marksPerQ", "negativeMark", "totalMarks", "subjects": [{ "name", "count" }] } ] }`

### GET /api/catalog
Auth required. Response:
```json
{
  "passActive": true, "passExpiresAt": null,
  "streak": 3,
  "exams": [
    { "id": "rrb-alp", "name": "RRB ALP", "category": "Railways", "totalQ": 75, "durationMin": 60,
      "tests": [
        { "id": "rrb-alp:pyq:1", "type": "pyq", "num": 1, "title": "Previous Year Paper 1", "totalQ": 75, "durationMin": 60, "pyqCount": 9, "locked": false },
        { "id": "rrb-alp:mock:1", "type": "mock", "num": 1, "title": "Mock Test 1", "totalQ": 75, "durationMin": 60, "pyqCount": 0, "locked": false }
      ] }
  ]
}
```
Each exam has 40 tests: 20 `pyq` + 20 `mock`. `pyqCount` = number of verified
real PYQs inside that paper. `locked` is true when the day pass is not active.

## Tests

### GET /api/tests/:exam/:type/:num
Auth required + active pass required (else 403 `{ "ok": false, "error": "pass_required" }`).
Response:
```json
{ "test": { "id", "exam", "type", "num", "totalQ", "durationMin", "marksPerQ", "negativeMark", "totalMarks" },
  "questions": [ { "id", "subject", "topic", "kind": "pyq" | "practice",
    "source": "Adda247", "sourceUrl": "https://...", "year": 2024, "shift": "29 Nov 2024 Shift 1",
    "qEn": "...", "qHi": "...", "optionsEn": ["...","...","...","..."], "optionsHi": ["...","...","...","..."] } ] }
```
No answers are sent with the test. `kind:"pyq"` = verified real previous-year
question (has `source`/`year`/`shift`). `kind:"practice"` = generated PYQ-pattern
practice question — never presented as a real PYQ.

## Attempts & analysis

### POST /api/attempts/submit
Auth required. Body:
```json
{ "testId": "rrb-alp:mock:1", "kind": "test",
  "answers": { "<questionId>": 0 }, "timeTakenSec": 1234 }
```
`kind` is `test` | `daily` | `topic` | `revision`. For `revision`, also send
`parentAttemptId`. For `daily`/`topic`, `testId` is the quiz id returned by the
quiz endpoints (e.g. `rrb-alp:daily:2026-12-04`).
Response (the full analysis):
```json
{ "attemptId": 12, "score": 42, "maxScore": 75, "correct": 48, "wrong": 20, "skipped": 7,
  "accuracy": 70.6, "rank": 1, "totalAttempts": 1, "percentile": 100,
  "subjectWise": [ { "subject": "Mathematics", "correct": 15, "total": 20, "score": 13.33 } ],
  "questions": [ { "id", "subject", "topic", "kind", "source", "year", "shift",
    "qEn", "qHi", "optionsEn", "optionsHi", "correctAnswer": 1, "chosen": 0,
    "solutionEn": "...", "solutionHi": "..." } ] }
```
Rank/percentile are computed across all stored attempts for that test.

### GET /api/attempts
Auth required. Response: `{ "attempts": [ { "id", "testId", "exam", "kind", "score", "maxScore", "accuracy", "createdAt" } ] }` newest first.

### GET /api/attempts/:id
Auth required. Response: the same full analysis object as submit returns.

### GET /api/attempts/:id/revision
Auth required. Response: `{ "attemptId": 12, "questions": [ <wrong questions only, no answers> ] }`
Submit the revision with POST /api/attempts/submit `{ kind: "revision", parentAttemptId: 12, testId: <same>, answers: {...} }`.

## Bookmarks

### POST /api/bookmarks
Auth required. Body: `{ "question": { <full question object WITH correctAnswer + solutions, as returned by analysis> } }`
Response: `{ "ok": true, "id": 5 }`

### GET /api/bookmarks
Auth required. Response: `{ "bookmarks": [ { "id", "question": {...}, "createdAt": "..." } ] }`

### DELETE /api/bookmarks/:id
Auth required. Response: `{ "ok": true }`

## Quizzes

### GET /api/quiz/topic?exam=rrb-alp&subject=Mathematics
Auth required + active pass. Response:
`{ "quizId": "rrb-alp:topic:Mathematics:2026-12-04", "exam": "rrb-alp", "subject": "Mathematics", "questions": [ 15 questions, no answers ] }`
Submit with POST /api/attempts/submit `{ kind: "topic", testId: <quizId>, answers }`.

### GET /api/quiz/daily
Auth required + active pass. Uses the user's target exam.
Response: `{ "quizId": "rrb-alp:daily:2026-12-04", "date": "2026-12-04", "exam": "rrb-alp", "questions": [ 10 questions, no answers ], "attempted": false, "streak": 3 }`
Submit with POST /api/attempts/submit `{ kind: "daily", testId: <quizId>, answers }`.

## Progress

### GET /api/progress
Auth required. Response:
```json
{ "totalAttempts": 12, "avgAccuracy": 68.4,
  "trend": [ { "date": "2026-12-04", "score": 42, "maxScore": 75, "accuracy": 70.6 } ],
  "weakest": [ { "subject": "General Science", "accuracy": 45.2, "total": 31 } ],
  "byExam": [ { "exam": "rrb-alp", "attempts": 5, "avgAccuracy": 71.0 } ] }
```

## Payments / day pass

### POST /api/payments/create-order
Auth required. Body: `{ planId }` — day/week/month/quarter (₹9/₹29/₹49/₹99).
Response in DEMO mode (no Razorpay keys): `{ "demo": true, "amount": 1000, "currency": "INR" }`
With keys configured: `{ "demo": false, "orderId": "...", "keyId": "...", "amount": 1000, "currency": "INR" }`
The frontend should use Razorpay Checkout with the order when `demo` is false.

### POST /api/pass/activate
Auth required. Body: `{ "method": "demo" }` or `{ "method": "razorpay", "paymentId": "...", "orderId": "..." }`
Response: `{ "ok": true, "passExpiresAt": "ISO date 24h later" }`

### GET /api/pass/status
Auth required. Response: `{ "active": true, "expiresAt": "..." }`

## Differentiators (added 4 Dec 2026)

### Mistake-reason analysis

### POST /api/attempts/:id/mistake-reasons
Auth required. Body: `{ "reasons": { "<questionId>": "concept" | "silly" | "time" | "guess" } }`
Reason labels shown to users: concept = "Concept nahi aata", silly = "Silly mistake",
time = "Time khatam", guess = "Guess kiya tha". Only wrongly-answered questions
of that attempt can be tagged. Response: `{ "ok": true }`

### GET /api/progress/mistakes
Auth required. Response:
```json
{ "totalTagged": 24,
  "byReason": [ { "reason": "concept", "label": "Concept nahi aata", "count": 12, "pct": 50 } ],
  "trend": [ { "date": "2026-12-04", "concept": 5, "silly": 2, "time": 1, "guess": 1 } ],
  "byTopic": [ { "topic": "Percentage", "subject": "Mathematics", "concept": 4, "silly": 1, "time": 0, "guess": 1 } ] }
```

### Adaptive weak-topic practice

### GET /api/practice/adaptive?exam=rrb-alp
Auth required + active pass. Uses the user's target exam if `exam` is omitted.
Builds a 15-question set made ONLY of the user's weakest topics (lowest
accuracy topics across their attempts; falls back to the exam's core topics
when there are no attempts yet).
Response: `{ "quizId": "rrb-alp:adaptive:2026-12-04", "exam": "rrb-alp", "topics": ["Percentage", "Trains"], "questions": [ 15 questions, no answers ] }`
Submit with POST /api/attempts/submit `{ kind: "adaptive", testId: <quizId>, answers }`.

### GET /api/plan
Auth required. Returns the personalized weekly (Mon–Sun) plan. Focus areas
are the user's weakest topics from topic-wise accuracy across attempts,
with recent attempts weighted more; the weakest topic gets the most
practice slots. The plan regenerates as performance changes, and with too
little data topics rotate by week — it is never the same plan every week.
Response includes `weekStart`, `weekEnd`, `personalized`, and `focusAreas`
(topic, subject, accuracy, attempted, wrong).
Response:
```json
{ "generatedAt": "2026-12-04",
  "days": [ { "day": 1, "date": "2026-12-04", "focus": ["Percentage", "Trains"],
    "tasks": ["15-question adaptive practice on Percentage", "Revise yesterday's wrong questions"] } ] }
```

### PYQ topic-weightage map

### GET /api/exams/:id/weightage
Auth required. Response:
```json
{ "exam": "rrb-alp", "totalRealPyqs": 9, "note": "Based on MockMantra's verified official-paper PYQs plus the exam's official pattern. Small sample — indicative, not exact.",
  "topics": [ { "topic": "Percentage", "subject": "Mathematics", "count": 3, "weightPct": 33.3 } ] }
```
Topics are ranked by how often they appear in the sourced real PYQs for that
exam. When an exam has few sourced PYQs, the note says so plainly.

### Low-data mode
- The frontend has a Low-data toggle (persisted in localStorage `mm_lowdata`):
  when ON, mascot illustrations are hidden, the UI avoids non-essential assets,
  and questions are fetched one screen at a time.
- Tests already opened are cached in localStorage, so an in-progress test keeps
  working if the connection drops; answers are submitted when back online.
- The API sends small JSON payloads (no answers with test questions) and the
  server enables gzip compression for API responses.


### GET /api/current-affairs
Auth required. Returns current-affairs items from the **last 3 calendar
months only** (`windowMonths: 3`, `fromDate` = cutoff). Items auto-add:
the server fetches public RSS feeds (The Hindu national/economy/science/
sport/international; no API key) at startup and every `CA_REFRESH_HOURS`
(default 6), keeps exam-relevant headline + short summary with `source`
and `sourceUrl`, and prunes anything older than 3 months. Curated notes
are served only while inside the same 3-month window. Set
`CA_AUTO_FETCH=false` to disable, or `CA_FEEDS=url|Source|Tag,...` to
override feeds. No MCQ is auto-generated from fetched items.
