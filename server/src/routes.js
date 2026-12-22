// MockMantra — API routes (see server/API.md for the contract).
import express from 'express';
import crypto from 'node:crypto';
import { db, getUserById, getUserByPhone, publicUser } from './db.js';
import { EXAMS, CATEGORIES, getExam, testId, parseTestId } from './exams.js';
import {
  buildPaper, buildTopicQuiz, buildDailyQuiz, buildAdaptiveQuiz, buildCurrentAffairsQuiz,
  getQuestionsByTestId, gradeQuestions, publicQuestion, pyqCountFor,
  realPyqByExam, istDateStr, subjectForTopic
} from './questions.js';
import { topicListForSubject } from './generator.js';
import { sendOtpSms, demoMode } from './sms.js';
import { createOrder, verifyRazorpayPayment, PASS_PLANS, getPlan } from './payments.js';
import { EXAM_NOTES } from './content.js';
import { getFreshCurrentAffairs, caCutoffDate } from './currentAffairs.js';
import { buildWeeklyPlan, rankFocusAreas } from './weeklyPlan.js';
import { buildNotesPdf } from './pdf.js';

export const router = express.Router();

const OTP_TTL_MS = 5 * 60 * 1000;
// Login sessions last 30 calendar months. They are refreshed on every
// authenticated request (sliding expiry), so a user who keeps using the app
// is never logged out. The pass is SEPARATE from the login
// session — it still lasts 24 hours (see PASS_DURATION_MS in payments.js)
// and only gates tests, never the login itself.
function sessionExpiresAt(fromMs = Date.now()) {
  const d = new Date(fromMs);
  d.setMonth(d.getMonth() + 30);
  return d.getTime();
}
const REASONS = {
  concept: 'Concept not clear',
  silly: 'Silly mistake',
  time: 'Ran out of time',
  guess: 'Guessed the answer'
};

// Freemium rule (21 Dec 2026): without a pass, exactly ONE test per exam
// stays open (Mock Test 1) so students can explore the app. Everything
// else unlocks with any pass plan. Payment is asked only when a locked
// test is opened — never right after login.
export const FREE_TEST = { type: 'mock', num: 1 };
export function isFreeTest(type, num) {
  return type === FREE_TEST.type && Number(num) === FREE_TEST.num;
}

function err(res, status, message) {
  return res.status(status).json({ ok: false, error: message });
}

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  const p = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits;
  return /^\d{10}$/.test(p) ? p : null;
}

function passStatus(userId) {
  const row = db.prepare('SELECT * FROM passes WHERE user_id = ?').get(userId);
  if (!row) return { active: false, expiresAt: null, planId: null, priceRupees: null, durationDays: null, activatedAt: null, daysLeft: 0 };
  const active = row.expires_at > Date.now();
  return {
    active,
    expiresAt: new Date(row.expires_at).toISOString(),
    planId: row.plan_id || null,
    priceRupees: row.price_rupees ?? null,
    durationDays: row.duration_days ?? null,
    activatedAt: row.activated_at ? new Date(row.activated_at).toISOString() : null,
    daysLeft: active ? Math.ceil((row.expires_at - Date.now()) / 86400000) : 0
  };
}

function auth(req, res, next) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return err(res, 401, 'Login required');
  const sess = db.prepare('SELECT * FROM sessions WHERE token = ? AND expires_at > ?').get(token, Date.now());
  if (!sess) return err(res, 401, 'Session expired — please login again');
  const user = getUserById(sess.user_id);
  if (!user) return err(res, 401, 'Session expired — please login again');
  // Sliding refresh: every authenticated request extends the login session to
  // a full 30 months from now. This never touches the day pass.
  const newExpiry = sessionExpiresAt();
  db.prepare('UPDATE sessions SET expires_at = ? WHERE token = ?').run(newExpiry, token);
  req.user = user;
  req.sessionExpiresAt = newExpiry;
  next();
}

function requirePass(req, res, next) {
  if (!passStatus(req.user.id).active) return err(res, 403, 'pass_required');
  next();
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
router.post('/auth/request-otp', async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  if (!phone) return err(res, 400, 'Enter a valid 10-digit mobile number');
  const code = String(Math.floor(100000 + Math.random() * 900000));
  db.prepare('INSERT INTO otps (phone, code, expires_at, attempts) VALUES (?, ?, ?, 0) ON CONFLICT(phone) DO UPDATE SET code = excluded.code, expires_at = excluded.expires_at, attempts = 0')
    .run(phone, code, Date.now() + OTP_TTL_MS);
  try {
    const sent = await sendOtpSms(phone, code);
    if (sent.demo || demoMode()) {
      return res.json({ ok: true, demo: true, otp: code, message: 'Demo mode: OTP is shown on screen.', expiresInSec: 300 });
    }
    return res.json({ ok: true, demo: false, message: `OTP sent to +91 ${phone} by SMS.`, expiresInSec: 300 });
  } catch (e) {
    console.error('[otp]', e);
    return err(res, 500, 'Could not send OTP. Please try again.');
  }
});

router.post('/auth/verify-otp', (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const otp = String(req.body?.otp || '').trim();
  if (!phone || !/^\d{6}$/.test(otp)) return err(res, 400, 'Enter the 6-digit OTP');
  const row = db.prepare('SELECT * FROM otps WHERE phone = ?').get(phone);
  if (!row || row.expires_at < Date.now()) return err(res, 401, 'OTP expired. Please request a new one.');
  if (row.attempts >= 5) {
    db.prepare('DELETE FROM otps WHERE phone = ?').run(phone);
    return err(res, 401, 'Too many wrong attempts. Please request a new OTP.');
  }
  if (row.code !== otp) {
    db.prepare('UPDATE otps SET attempts = attempts + 1 WHERE phone = ?').run(phone);
    return err(res, 401, 'Incorrect OTP. Please try again.');
  }
  db.prepare('DELETE FROM otps WHERE phone = ?').run(phone);
  let user = getUserByPhone(phone);
  const isNewUser = !user;
  if (!user) {
    const info = db.prepare('INSERT INTO users (phone) VALUES (?)').run(phone);
    user = getUserById(Number(info.lastInsertRowid));
  }
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(token, user.id, Date.now(), sessionExpiresAt());
  res.json({ ok: true, token, isNewUser, user: publicUser(user) });
});

router.get('/auth/session', auth, (req, res) => {
  const pass = passStatus(req.user.id);
  res.json({
    loggedIn: true,
    user: publicUser(req.user),
    passActive: pass.active,
    passExpiresAt: pass.expiresAt,
    pass,
    plans: PASS_PLANS,
    // Login session expiry (30 months, refreshed on every authenticated
    // request). The client shows the payment step only when passActive is
    // false — never just because the user reopened the app.
    sessionExpiresAt: new Date(req.sessionExpiresAt).toISOString()
  });
});

router.post('/auth/logout', auth, (req, res) => {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------
router.post('/profile', auth, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim();
  const targetExam = String(req.body?.targetExam || '').trim();
  const dob = String(req.body?.dob || '').trim() || null;
  let selectedExams = Array.isArray(req.body?.selectedExams)
    ? req.body.selectedExams.filter((id) => getExam(id))
    : [];
  if (name.length < 2) return err(res, 400, 'Please enter your name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(res, 400, 'Please enter a valid email address');
  if (!getExam(targetExam)) return err(res, 400, 'Please choose the exam you are preparing for');
  if (dob && !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return err(res, 400, 'Please enter a valid date of birth');
  if (!selectedExams.includes(targetExam)) selectedExams = [targetExam, ...selectedExams];
  db.prepare('UPDATE users SET name = ?, email = ?, target_exam = ?, dob = ?, selected_exams = ? WHERE id = ?')
    .run(name, email, targetExam, dob, JSON.stringify(selectedExams), req.user.id);
  res.json({ ok: true, user: publicUser(getUserById(req.user.id)) });
});

// Full profile: personal details + performance + pass details.
router.get('/profile/me', auth, (req, res) => {
  const rows = db.prepare('SELECT * FROM attempts WHERE user_id = ? ORDER BY created_at ASC').all(req.user.id);
  const totalAttempts = rows.length;
  const avgAccuracy = totalAttempts ? Math.round((rows.reduce((a, r) => a + r.accuracy, 0) / totalAttempts) * 10) / 10 : 0;
  const avgScorePct = totalAttempts
    ? Math.round((rows.reduce((a, r) => a + (r.max_score ? (r.score / r.max_score) * 100 : 0), 0) / totalAttempts) * 10) / 10
    : 0;
  const byExamMap = {};
  for (const r of rows) {
    byExamMap[r.exam] = byExamMap[r.exam] || { exam: r.exam, attempts: 0, totalAcc: 0 };
    byExamMap[r.exam].attempts++;
    byExamMap[r.exam].totalAcc += r.accuracy;
  }
  res.json({
    user: publicUser(req.user),
    pass: passStatus(req.user.id),
    plans: PASS_PLANS,
    performance: {
      totalAttempts,
      avgAccuracy,
      avgScorePct,
      streak: getStreak(req.user.id),
      byExam: Object.values(byExamMap).map((e) => ({
        exam: e.exam, examName: getExam(e.exam)?.name || e.exam,
        attempts: e.attempts, avgAccuracy: Math.round((e.totalAcc / e.attempts) * 10) / 10
      }))
    }
  });
});

// ---------------------------------------------------------------------------
// Exams & catalogue
// ---------------------------------------------------------------------------
router.get('/exams', (req, res) => {
  res.json({ exams: EXAMS, categories: CATEGORIES, plans: PASS_PLANS });
});

router.get('/catalog', auth, (req, res) => {
  const pass = passStatus(req.user.id);
  const exams = EXAMS.map((exam) => {
    const tests = [];
    for (const type of ['pyq', 'mock']) {
      for (let num = 1; num <= 20; num++) {
        tests.push({
          id: testId(exam.id, type, num),
          type, num,
          title: type === 'pyq' ? `Previous Year Paper ${num}` : `Mock Test ${num}`,
          totalQ: exam.totalQ,
          durationMin: exam.durationMin,
          pyqCount: type === 'pyq' ? pyqCountFor(exam.id, num) : 0,
          free: isFreeTest(type, num),
          locked: !pass.active && !isFreeTest(type, num)
        });
      }
    }
    return { ...exam, tests };
  });
  res.json({ passActive: pass.active, passExpiresAt: pass.expiresAt, pass, plans: PASS_PLANS, categories: CATEGORIES, streak: getStreak(req.user.id), exams });
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
router.get('/tests/:exam/:type/:num', auth, (req, res) => {
  if (!passStatus(req.user.id).active && !isFreeTest(req.params.type, req.params.num)) {
    return err(res, 403, 'pass_required');
  }
  const paper = buildPaper(req.params.exam, req.params.type, Number(req.params.num));
  if (!paper) return err(res, 404, 'Test not found');
  res.json({ test: paper.test, questions: paper.questions.map(publicQuestion) });
});

// ---------------------------------------------------------------------------
// Attempts
// ---------------------------------------------------------------------------
function attemptAnalysis(row) {
  const built = getQuestionsByTestId(row.test_id);
  if (!built) return null;
  const exam = getExam(built.exam) || getExam(row.exam) || { totalQ: built.questions.length, marksPerQ: 1, negativeMark: 0 };
  const answers = JSON.parse(row.answers_json || '{}');
  let questions = built.questions;
  let examForGrade = exam;
  if (row.kind === 'revision') {
    // Grade only the re-attempted (previously wrong) subset.
    const wrongIds = Object.keys(answers);
    questions = built.questions.filter((q) => wrongIds.includes(q.id));
    examForGrade = { ...exam, totalQ: questions.length };
  }
  const graded = gradeQuestions(questions, answers, examForGrade);
  return {
    attemptId: row.id, testId: row.test_id, exam: row.exam, kind: row.kind,
    createdAt: row.created_at,
    ...graded
  };
}

function rankFor(testIdStr, score) {
  const rows = db.prepare('SELECT score FROM attempts WHERE test_id = ?').all(testIdStr);
  const total = rows.length;
  const above = rows.filter((r) => r.score > score).length;
  const below = rows.filter((r) => r.score < score).length;
  return { rank: above + 1, totalAttempts: total, percentile: total <= 1 ? 100 : Math.round((below / (total - 1)) * 100) };
}

router.post('/attempts/submit', auth, (req, res) => {
  const { testId: testIdStr, kind = 'test', answers = {}, timeTakenSec = 0, parentAttemptId = null } = req.body || {};
  const built = getQuestionsByTestId(String(testIdStr || ''));
  if (!built) return err(res, 404, 'Test not found');
  const exam = getExam(built.exam) || (built.exam === 'current-affairs'
    ? { id: 'current-affairs', name: 'Current Affairs', totalQ: built.questions.length, marksPerQ: 1, negativeMark: 0 }
    : null);
  if (!exam) return err(res, 404, 'Exam not found');
  let questions = built.questions;
  let examForGrade = exam;
  if (kind === 'revision') {
    if (!parentAttemptId) return err(res, 400, 'parentAttemptId is required for revision');
    const parent = db.prepare('SELECT * FROM attempts WHERE id = ? AND user_id = ?').get(parentAttemptId, req.user.id);
    if (!parent) return err(res, 404, 'Original attempt not found');
    const parentAnswers = JSON.parse(parent.answers_json || '{}');
    const wrongIds = built.questions
      .filter((q) => parentAnswers[q.id] !== undefined && parentAnswers[q.id] !== null && Number(parentAnswers[q.id]) !== q.answer)
      .map((q) => q.id);
    questions = built.questions.filter((q) => wrongIds.includes(q.id));
    examForGrade = { ...exam, totalQ: questions.length };
  }
  const graded = gradeQuestions(questions, answers, examForGrade);
  const info = db.prepare(
    'INSERT INTO attempts (user_id, test_id, exam, kind, score, max_score, correct, wrong, skipped, accuracy, answers_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(req.user.id, String(testIdStr), built.exam, kind, graded.score, graded.maxScore, graded.correct, graded.wrong, graded.skipped, graded.accuracy, JSON.stringify(answers));
  const attemptId = Number(info.lastInsertRowid);
  const rank = rankFor(String(testIdStr), graded.score);
  res.json({ attemptId, timeTakenSec, ...graded, ...rank });
});

router.get('/attempts', auth, (req, res) => {
  const rows = db.prepare(
    'SELECT id, test_id, exam, kind, score, max_score, accuracy, created_at FROM attempts WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100'
  ).all(req.user.id);
  res.json({ attempts: rows.map((r) => ({ id: r.id, testId: r.test_id, exam: r.exam, kind: r.kind, score: r.score, maxScore: r.max_score, accuracy: r.accuracy, createdAt: r.created_at })) });
});

router.get('/attempts/:id', auth, (req, res) => {
  const row = db.prepare('SELECT * FROM attempts WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) return err(res, 404, 'Attempt not found');
  const analysis = attemptAnalysis(row);
  if (!analysis) return err(res, 404, 'Could not rebuild this test');
  res.json(analysis);
});

router.get('/attempts/:id/revision', auth, (req, res) => {
  const row = db.prepare('SELECT * FROM attempts WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) return err(res, 404, 'Attempt not found');
  const built = getQuestionsByTestId(row.test_id);
  if (!built) return err(res, 404, 'Could not rebuild this test');
  const answers = JSON.parse(row.answers_json || '{}');
  const wrong = built.questions.filter(
    (q) => answers[q.id] !== undefined && answers[q.id] !== null && Number(answers[q.id]) !== q.answer
  );
  res.json({ attemptId: row.id, testId: row.test_id, questions: wrong.map(publicQuestion) });
});

// ---------------------------------------------------------------------------
// Mistake reasons
// ---------------------------------------------------------------------------
router.post('/attempts/:id/mistake-reasons', auth, (req, res) => {
  const row = db.prepare('SELECT * FROM attempts WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) return err(res, 404, 'Attempt not found');
  const reasons = req.body?.reasons || {};
  const built = getQuestionsByTestId(row.test_id);
  const answers = JSON.parse(row.answers_json || '{}');
  const wrongIds = new Set(
    (built?.questions || []).filter((q) => answers[q.id] !== undefined && answers[q.id] !== null && Number(answers[q.id]) !== q.answer).map((q) => q.id)
  );
  const upsert = db.prepare(
    'INSERT INTO mistake_reasons (user_id, attempt_id, question_id, reason) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, attempt_id, question_id) DO UPDATE SET reason = excluded.reason'
  );
  let saved = 0;
  for (const [qid, reason] of Object.entries(reasons)) {
    if (!REASONS[reason] || !wrongIds.has(qid)) continue;
    upsert.run(req.user.id, row.id, qid, reason);
    saved++;
  }
  res.json({ ok: true, saved });
});

router.get('/progress/mistakes', auth, (req, res) => {
  const rows = db.prepare(
    `SELECT mr.reason, mr.question_id, mr.created_at, a.test_id
     FROM mistake_reasons mr JOIN attempts a ON a.id = mr.attempt_id
     WHERE mr.user_id = ? ORDER BY mr.created_at ASC`
  ).all(req.user.id);
  const byReason = Object.keys(REASONS).map((reason) => ({
    reason, label: REASONS[reason],
    count: rows.filter((r) => r.reason === reason).length
  }));
  const total = rows.length || 1;
  byReason.forEach((b) => { b.pct = Math.round((b.count / rows.length) * 1000) / 10 || 0; });
  const trendMap = {};
  for (const r of rows) {
    const date = String(r.created_at).slice(0, 10);
    trendMap[date] = trendMap[date] || { date, concept: 0, silly: 0, time: 0, guess: 0 };
    trendMap[date][r.reason]++;
  }
  // Topic breakdown needs the question topic: rebuild from the attempt.
  const byTopicMap = {};
  const builtCache = {};
  for (const r of rows) {
    if (!builtCache[r.test_id]) builtCache[r.test_id] = getQuestionsByTestId(r.test_id);
    const q = builtCache[r.test_id]?.questions.find((x) => x.id === r.question_id);
    if (!q) continue;
    const key = `${q.subject} • ${q.topic}`;
    byTopicMap[key] = byTopicMap[key] || { topic: q.topic, subject: q.subject, concept: 0, silly: 0, time: 0, guess: 0, total: 0 };
    byTopicMap[key][r.reason]++;
    byTopicMap[key].total++;
  }
  res.json({
    totalTagged: rows.length,
    byReason,
    trend: Object.values(trendMap).sort((a, b) => a.date.localeCompare(b.date)),
    byTopic: Object.values(byTopicMap).sort((a, b) => b.total - a.total)
  });
});

// ---------------------------------------------------------------------------
// Bookmarks
// ---------------------------------------------------------------------------
router.post('/bookmarks', auth, (req, res) => {
  const q = req.body?.question;
  if (!q || !q.id || !q.qEn) return err(res, 400, 'Invalid question');
  const info = db.prepare('INSERT INTO bookmarks (user_id, question_json) VALUES (?, ?)').run(req.user.id, JSON.stringify(q));
  res.json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.get('/bookmarks', auth, (req, res) => {
  const rows = db.prepare('SELECT * FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC, id DESC').all(req.user.id);
  res.json({ bookmarks: rows.map((r) => ({ id: r.id, question: JSON.parse(r.question_json), createdAt: r.created_at })) });
});

router.delete('/bookmarks/:id', auth, (req, res) => {
  db.prepare('DELETE FROM bookmarks WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Quizzes
// ---------------------------------------------------------------------------
router.get('/quiz/topic', auth, requirePass, (req, res) => {
  const examId = String(req.query.exam || req.user.target_exam || '');
  const subject = String(req.query.subject || '');
  const quiz = buildTopicQuiz(examId, subject);
  if (!quiz) return err(res, 404, 'Topic quiz not available for this subject');
  res.json({ quizId: quiz.quizId, exam: quiz.exam, subject: quiz.subject, questions: quiz.questions.map(publicQuestion) });
});

router.get('/quiz/daily', auth, requirePass, (req, res) => {
  const examId = req.user.target_exam || 'rrb-alp';
  const quiz = buildDailyQuiz(examId);
  if (!quiz) return err(res, 404, 'Daily quiz not available');
  const attempted = db.prepare("SELECT id FROM attempts WHERE user_id = ? AND kind = 'daily' AND test_id = ?").get(req.user.id, quiz.quizId);
  res.json({
    quizId: quiz.quizId, date: quiz.date, exam: quiz.exam,
    questions: quiz.questions.map(publicQuestion),
    attempted: Boolean(attempted), streak: getStreak(req.user.id)
  });
});

// ---------------------------------------------------------------------------
// Adaptive practice + 7-day plan
// ---------------------------------------------------------------------------
function topicStats(userId, examId) {
  // Aggregate per-topic accuracy across the user's attempts for one exam.
  const rows = db.prepare(
    "SELECT test_id, answers_json, created_at FROM attempts WHERE user_id = ? AND exam = ? AND kind IN ('test', 'daily', 'topic', 'adaptive') ORDER BY created_at DESC LIMIT 50"
  ).all(userId, examId);
  const stats = {};
  const builtCache = {};
  for (const row of rows) {
    if (!builtCache[row.test_id]) builtCache[row.test_id] = getQuestionsByTestId(row.test_id);
    const built = builtCache[row.test_id];
    if (!built) continue;
    const answers = JSON.parse(row.answers_json || '{}');
    // Recent attempts count more: weakness must reflect how the student is
    // doing NOW, so last week's mistakes outweigh two-month-old ones.
    const ageDays = Math.max(0, (Date.now() - new Date(String(row.created_at).replace(' ', 'T') + 'Z').getTime()) / 86400000);
    const weight = ageDays <= 7 ? 1 : ageDays <= 30 ? 0.7 : 0.4;
    for (const q of built.questions) {
      const chosen = answers[q.id];
      if (chosen === undefined || chosen === null || chosen === '') continue;
      const key = `${q.subject}|||${q.topic}`;
      const s = (stats[key] = stats[key] || { subject: q.subject, topic: q.topic, attempted: 0, wrong: 0, weightedAttempted: 0, weightedWrong: 0 });
      s.attempted++;
      s.weightedAttempted += weight;
      if (Number(chosen) !== q.answer) { s.wrong++; s.weightedWrong += weight; }
    }
  }
  return Object.values(stats).map((s) => ({
    ...s,
    accuracy: s.attempted ? Math.round(((s.attempted - s.wrong) / s.attempted) * 1000) / 10 : 0,
    wrongRate: s.attempted ? s.wrong / s.attempted : 0
  }));
}

const FALLBACK_TOPICS = {
  quant: ['Percentage', 'Profit & Loss', 'Simple Interest'],
  reasoning: ['Number Series', 'Coding-Decoding', 'Blood Relations'],
  english: ['Synonyms', 'Antonyms', 'Idioms'],
  science: ['Physics', 'Chemistry', 'Biology'],
  ga: ['Capitals', 'Constitution', 'Sports']
};

function weakestTopics(userId, examId, count = 3) {
  const stats = topicStats(userId, examId).filter((s) => s.attempted >= 2);
  const sorted = stats.sort((a, b) => b.wrongRate - a.wrongRate || b.attempted - a.attempted);
  const picked = sorted.slice(0, count).map((s) => s.topic);
  if (picked.length >= count) return picked;
  const exam = getExam(examId);
  const fallbacks = [];
  for (const s of exam.subjects) {
    const fam = s.name.toLowerCase().includes('english') ? 'english'
      : s.name.toLowerCase().includes('reason') ? 'reasoning'
      : s.name.toLowerCase().includes('science') ? 'science'
      : ['awareness', 'knowledge', 'history', 'polity', 'geography', 'economy', 'ethics', 'bihar', 'current'].some((k) => s.name.toLowerCase().includes(k)) ? 'ga'
      : 'quant';
    for (const t of FALLBACK_TOPICS[fam]) {
      if (!picked.includes(t) && !fallbacks.includes(t)) fallbacks.push(t);
    }
  }
  return [...picked, ...fallbacks].slice(0, count);
}

router.get('/practice/adaptive', auth, requirePass, (req, res) => {
  const examId = String(req.query.exam || req.user.target_exam || '');
  const exam = getExam(examId);
  if (!exam) return err(res, 404, 'Exam not found');
  const topics = weakestTopics(req.user.id, examId, 3);
  const quiz = buildAdaptiveQuiz(examId, topics);
  if (!quiz) return err(res, 404, 'Adaptive practice not available');
  res.json({ quizId: quiz.quizId, exam: quiz.exam, topics: quiz.topics, questions: quiz.questions.map(publicQuestion) });
});

router.get('/plan', auth, (req, res) => {
  const examId = req.user.target_exam || 'rrb-alp';
  const exam = getExam(examId);
  const stats = topicStats(req.user.id, examId);
  const avgAccuracy = stats.length
    ? Math.round((stats.reduce((a, s) => a + (s.attempted - s.wrong), 0) / Math.max(1, stats.reduce((a, s) => a + s.attempted, 0))) * 1000) / 10
    : null;
  // Personalized weekly plan: weakest topics (recency-weighted) get the most
  // slots; thin data rotates by week so the plan never repeats identically.
  const focusAreas = rankFocusAreas(stats, 5);
  const rotationPool = [];
  for (const subj of exam?.subjects || []) {
    for (const topic of topicListForSubject(subj.name, examId)) {
      rotationPool.push({ subject: subj.name, topic });
    }
  }
  res.json(buildWeeklyPlan({
    examId, todayStr: istDateStr(), focusAreas, rotationPool, avgAccuracy
  }));
});

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------
function getStreak(userId) {
  const rows = db.prepare(
    "SELECT DISTINCT substr(created_at, 1, 10) AS d FROM attempts WHERE user_id = ? AND kind = 'daily' ORDER BY d DESC"
  ).all(userId);
  if (!rows.length) return 0;
  const dates = new Set(rows.map((r) => r.d));
  let streak = 0;
  let cursor = new Date();
  // Allow the streak to start from yesterday if today has no attempt yet.
  if (!dates.has(istDateStr(cursor))) cursor = new Date(cursor.getTime() - 86400000);
  while (dates.has(istDateStr(cursor))) {
    streak++;
    cursor = new Date(cursor.getTime() - 86400000);
  }
  return streak;
}

router.get('/progress', auth, (req, res) => {
  const rows = db.prepare(
    'SELECT * FROM attempts WHERE user_id = ? ORDER BY created_at ASC'
  ).all(req.user.id);
  const totalAttempts = rows.length;
  const avgAccuracy = totalAttempts ? Math.round((rows.reduce((a, r) => a + r.accuracy, 0) / totalAttempts) * 10) / 10 : 0;
  const trendMap = {};
  for (const r of rows) {
    const date = String(r.created_at).slice(0, 10);
    trendMap[date] = trendMap[date] || { date, attempts: 0, totalScore: 0, totalMax: 0, totalAcc: 0 };
    trendMap[date].attempts++;
    trendMap[date].totalScore += r.score;
    trendMap[date].totalMax += r.max_score;
    trendMap[date].totalAcc += r.accuracy;
  }
  const trend = Object.values(trendMap).sort((a, b) => a.date.localeCompare(b.date)).map((t) => ({
    date: t.date, attempts: t.attempts,
    score: Math.round(t.totalScore * 100) / 100, maxScore: Math.round(t.totalMax * 100) / 100,
    accuracy: Math.round((t.totalAcc / t.attempts) * 10) / 10
  }));
  // Weakest subjects across attempts (rebuild to get subjects).
  const subjStats = {};
  const builtCache = {};
  for (const row of rows) {
    if (!builtCache[row.test_id]) builtCache[row.test_id] = getQuestionsByTestId(row.test_id);
    const built = builtCache[row.test_id];
    if (!built) continue;
    const answers = JSON.parse(row.answers_json || '{}');
    for (const q of built.questions) {
      const chosen = answers[q.id];
      if (chosen === undefined || chosen === null || chosen === '') continue;
      const s = (subjStats[q.subject] = subjStats[q.subject] || { subject: q.subject, attempted: 0, correct: 0 });
      s.attempted++;
      if (Number(chosen) === q.answer) s.correct++;
    }
  }
  const weakest = Object.values(subjStats)
    .filter((s) => s.attempted >= 3)
    .map((s) => ({ subject: s.subject, accuracy: Math.round((s.correct / s.attempted) * 1000) / 10, total: s.attempted }))
    .sort((a, b) => a.accuracy - b.accuracy);
  const byExamMap = {};
  for (const r of rows) {
    byExamMap[r.exam] = byExamMap[r.exam] || { exam: r.exam, attempts: 0, totalAcc: 0 };
    byExamMap[r.exam].attempts++;
    byExamMap[r.exam].totalAcc += r.accuracy;
  }
  const byExam = Object.values(byExamMap).map((e) => ({ exam: e.exam, attempts: e.attempts, avgAccuracy: Math.round((e.totalAcc / e.attempts) * 10) / 10 }));
  res.json({ totalAttempts, avgAccuracy, trend, weakest, byExam, streak: getStreak(req.user.id) });
});

// ---------------------------------------------------------------------------
// PYQ topic weightage
// ---------------------------------------------------------------------------
router.get('/exams/:id/weightage', auth, (req, res) => {
  const exam = getExam(req.params.id);
  if (!exam) return err(res, 404, 'Exam not found');
  const reals = realPyqByExam(exam.id);
  const counts = {};
  for (const r of reals) {
    const key = `${r.subject}|||${r.topic}`;
    counts[key] = counts[key] || { topic: r.topic, subject: r.subject, count: 0 };
    counts[key].count++;
  }
  const topics = Object.values(counts)
    .map((t) => ({ ...t, weightPct: Math.round((t.count / Math.max(1, reals.length)) * 1000) / 10 }))
    .sort((a, b) => b.count - a.count);
  res.json({
    exam: exam.id,
    totalRealPyqs: reals.length,
    note: reals.length < 20
      ? 'Based on MockMantra’s verified official-paper PYQs. Small sample — indicative, not exact. The more official PYQs we add, the sharper this map gets.'
      : 'Based on MockMantra’s verified official-paper PYQs for this exam.',
    topics
  });
});

// ---------------------------------------------------------------------------
// Current affairs + revision notes (PDF)
// ---------------------------------------------------------------------------
router.get('/current-affairs', auth, (req, res) => {
  const tag = String(req.query.tag || '');
  // Only the last 3 months, auto-updated from public feeds (see
  // currentAffairs.js). Older items are filtered out and pruned.
  const items = getFreshCurrentAffairs(tag);
  res.json({
    items,
    passActive: passStatus(req.user.id).active,
    windowMonths: 3,
    fromDate: caCutoffDate()
  });
});

router.get('/quiz/current-affairs', auth, requirePass, (req, res) => {
  const quiz = buildCurrentAffairsQuiz();
  const attempted = db.prepare("SELECT id FROM attempts WHERE user_id = ? AND kind = 'current-affairs' AND test_id = ?").get(req.user.id, quiz.quizId);
  res.json({
    quizId: quiz.quizId, date: quiz.date, exam: quiz.exam,
    questions: quiz.questions.map(publicQuestion),
    attempted: Boolean(attempted)
  });
});

router.get('/notes', auth, (req, res) => {
  res.json({
    notes: Object.entries(EXAM_NOTES).map(([category, n]) => ({
      category, title: n.title, sections: (n.sections || []).map((s) => s.heading)
    }))
  });
});

router.get('/notes/:category/pdf', auth, (req, res) => {
  const category = decodeURIComponent(req.params.category);
  const notes = EXAM_NOTES[category];
  if (!notes) return err(res, 404, 'Notes not found for this exam');
  const pdf = buildNotesPdf({ title: notes.title, subtitle: `${category} - Key Revision Notes`, sections: notes.sections });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="MockMantra-${category.replace(/[^A-Za-z0-9]+/g, '-')}-Notes.pdf"`);
  res.send(pdf);
});

// ---------------------------------------------------------------------------
// Payments / pass plans
// ---------------------------------------------------------------------------
router.get('/payments/plans', (req, res) => {
  res.json({ plans: PASS_PLANS });
});

router.post('/payments/create-order', auth, async (req, res) => {
  try {
    const order = await createOrder(req.body?.planId);
    res.json(order);
  } catch (e) {
    console.error('[payments]', e);
    return err(res, 500, 'Could not create a payment order. Please try again.');
  }
});

router.post('/pass/activate', auth, (req, res) => {
  const { method, paymentId, orderId, signature, planId } = req.body || {};
  const plan = getPlan(planId);
  if (method === 'razorpay') {
    if (!paymentId || !orderId || !signature) return err(res, 400, 'Payment details missing');
    if (!verifyRazorpayPayment(orderId, paymentId, signature)) return err(res, 400, 'Payment verification failed');
  } else if (method !== 'demo') {
    return err(res, 400, 'Unknown payment method');
  }
  // Stack on top of any remaining pass time instead of wasting it.
  const current = passStatus(req.user.id);
  const base = current.active ? new Date(current.expiresAt).getTime() : Date.now();
  const expiresAt = base + plan.durationDays * 86400000;
  db.prepare(`INSERT INTO passes (user_id, expires_at, plan_id, price_rupees, duration_days, activated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET expires_at = excluded.expires_at, plan_id = excluded.plan_id,
      price_rupees = excluded.price_rupees, duration_days = excluded.duration_days, activated_at = excluded.activated_at`)
    .run(req.user.id, expiresAt, plan.id, plan.priceRupees, plan.durationDays, Date.now());
  res.json({ ok: true, passExpiresAt: new Date(expiresAt).toISOString(), pass: passStatus(req.user.id) });
});

router.get('/pass/status', auth, (req, res) => {
  const pass = passStatus(req.user.id);
  res.json({ active: pass.active, expiresAt: pass.expiresAt, pass, plans: PASS_PLANS });
});
