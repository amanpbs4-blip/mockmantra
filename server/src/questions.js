// MockMantra — paper building: full-length tests, topic quizzes, daily quiz,
// adaptive practice sets. Papers are deterministic: the same id always
// rebuilds the same questions, so grading re-generates the paper server-side.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getExam, testId, parseTestId } from './exams.js';
import { generateQuestionFor, generateQuestionForTopic } from './generator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');

export const REAL_PER_PYQ_PAPER = 10;

let realPyqCache = null;
export function loadRealPyq() {
  if (realPyqCache) return realPyqCache;
  try {
    realPyqCache = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'real-pyq.json'), 'utf8'));
  } catch {
    realPyqCache = [];
  }
  return realPyqCache;
}

export function realPyqByExam(examId) {
  return loadRealPyq().filter((q) => q.exam === examId);
}

/** Real PYQs for one PYQ paper, rotated so each of the 20 papers opens with
 *  a different window of the verified questions. */
export function rotatedRealPyqs(examId, num) {
  const list = realPyqByExam(examId);
  if (!list.length) return [];
  const start = ((num - 1) * REAL_PER_PYQ_PAPER) % list.length;
  const out = [];
  for (let i = 0; i < Math.min(REAL_PER_PYQ_PAPER, list.length); i++) {
    out.push(list[(start + i) % list.length]);
  }
  return out;
}

export function pyqCountFor(examId, num) {
  return rotatedRealPyqs(examId, num).length;
}

function realToQuestion(r, examId, type, num, index) {
  return {
    id: `${examId}:${type}:${num}:${index}`,
    subject: r.subject,
    topic: r.topic,
    kind: 'pyq',
    source: r.source || 'Official paper',
    sourceUrl: r.sourceUrl || null,
    year: r.year,
    shift: r.shift || null,
    qEn: r.questionEn,
    qHi: r.questionHi,
    optionsEn: r.optionsEn,
    optionsHi: r.optionsHi,
    answer: r.answer,
    solutionEn: r.solutionEn,
    solutionHi: r.solutionHi
  };
}


/** Turn a one-line solution into clear step-by-step lines.
 *  Already-stepped solutions (fact questions) pass through unchanged. */
export function elaborateSolution(text, lang = 'en') {
  const t = String(text || '').trim();
  if (!t) return t;
  if (/^(Step|चरण)\s*1/.test(t)) return t;
  // Split on sentence ends, semicolons and implication arrows.
  const parts = t
    .split(/(?<=[.।])\s+|;\s*|\s*⇒\s*/)
    .map((x) => x.trim().replace(/[.।]$/, ''))
    .filter(Boolean);
  if (parts.length <= 1) {
    const label = lang === 'hi' ? 'चरण' : 'Step';
    const ans = lang === 'hi' ? 'उत्तर' : 'Answer';
    return `${label} 1: ${parts[0] || t}.\n${ans}: ${parts[0] || t}.`;
  }
  const label = lang === 'hi' ? 'चरण' : 'Step';
  const lines = parts.map((part, i) => `${label} ${i + 1}: ${part}.`);
  lines.push(`${lang === 'hi' ? 'उत्तर' : 'Answer'}: ${parts[parts.length - 1]}.`);
  return lines.join('\n');
}

function withSteps(q) {
  return {
    ...q,
    solutionEn: elaborateSolution(q.solutionEn, 'en'),
    solutionHi: elaborateSolution(q.solutionHi, 'hi')
  };
}

const normQ = (q) => String(q.qEn || '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Generate one question for a slot, retrying with variant seeds until it
 *  is not a repeat of a question already used in this paper/quiz. */
function uniqueQuestion(seedBase, subject, examId, used, topic = undefined) {
  let last = null;
  for (let attempt = 0; attempt < 400; attempt++) {
    const seed = attempt === 0 ? seedBase : `${seedBase}:retry${attempt}`;
    const g = topic !== undefined
      ? generateQuestionForTopic(seed, subject, topic, examId)
      : generateQuestionFor(seed, subject, examId);
    last = g;
    if (!used.has(normQ(g))) {
      used.add(normQ(g));
      return g;
    }
  }
  // Bank exhausted for this subject: keep the last generated question
  // (should not happen with current bank sizes; logged for visibility).
  console.warn('[questions] could not dedupe', seedBase, subject);
  used.add(normQ(last));
  return last;
}

/** Build a full-length paper. Returns { test, questions } (WITH answers —
 *  the route layer strips answers before sending to the client). */
export function buildPaper(examId, type, num) {
  const exam = getExam(examId);
  if (!exam || (type !== 'pyq' && type !== 'mock') || num < 1 || num > 20) return null;
  const slots = [];
  for (const s of exam.subjects) {
    for (let i = 0; i < s.count; i++) slots.push(s.name);
  }
  const used = new Set();
  const questions = slots.map((subject, i) => {
    const g = uniqueQuestion(`${examId}:${type}:${num}:${i}`, subject, examId, used);
    return withSteps({
      id: `${examId}:${type}:${num}:${i}`,
      subject, topic: g.topic, kind: 'practice',
      qEn: g.qEn, qHi: g.qHi, optionsEn: g.optionsEn, optionsHi: g.optionsHi,
      answer: g.answer, solutionEn: g.solutionEn, solutionHi: g.solutionHi
    });
  });
  if (type === 'pyq') {
    const reals = rotatedRealPyqs(examId, num);
    const realUsed = new Set();
    reals.forEach((r, k) => {
      if (k >= questions.length) return;
      const key = String(r.questionEn || '').toLowerCase().replace(/\s+/g, ' ').trim();
      if (realUsed.has(key)) return; // never repeat a real PYQ in one paper
      realUsed.add(key);
      questions[k] = withSteps(realToQuestion(r, examId, type, num, k));
    });
  }
  return {
    test: {
      id: testId(examId, type, num), exam: examId, type, num,
      totalQ: exam.totalQ, durationMin: exam.durationMin,
      marksPerQ: exam.marksPerQ, negativeMark: exam.negativeMark, totalMarks: exam.totalMarks
    },
    questions
  };
}

export function publicQuestion(q) {
  const { answer, solutionEn, solutionHi, ...rest } = q;
  return rest;
}

/** IST date string YYYY-MM-DD (daily quiz / topic quiz seeds). */
export function istDateStr(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

function allocateCounts(exam, total) {
  // Split `total` questions across the exam's subjects proportionally.
  const sum = exam.subjects.reduce((a, s) => a + s.count, 0);
  const counts = exam.subjects.map((s) => Math.max(1, Math.round((s.count / sum) * total)));
  let diff = total - counts.reduce((a, b) => a + b, 0);
  let i = 0;
  while (diff !== 0) {
    counts[i % counts.length] += diff > 0 ? 1 : -1;
    diff += diff > 0 ? -1 : 1;
    i++;
  }
  return exam.subjects.map((s, idx) => ({ subject: s.name, count: counts[idx] }));
}

export function buildTopicQuiz(examId, subject, dateStr = istDateStr()) {
  const exam = getExam(examId);
  if (!exam || !exam.subjects.some((s) => s.name === subject)) return null;
  const quizId = `${examId}:topic:${encodeURIComponent(subject)}:${dateStr}`;
  const used = new Set();
  const questions = Array.from({ length: 15 }, (_, i) => {
    const g = uniqueQuestion(`${quizId}:${i}`, subject, examId, used, null);
    return withSteps({
      id: `${quizId}:${i}`, subject, topic: g.topic, kind: 'practice',
      qEn: g.qEn, qHi: g.qHi, optionsEn: g.optionsEn, optionsHi: g.optionsHi,
      answer: g.answer, solutionEn: g.solutionEn, solutionHi: g.solutionHi
    });
  });
  return { quizId, exam: examId, subject, questions };
}

export function buildDailyQuiz(examId, dateStr = istDateStr()) {
  const exam = getExam(examId);
  if (!exam) return null;
  const quizId = `${examId}:daily:${dateStr}`;
  const alloc = allocateCounts(exam, 10);
  const questions = [];
  const used = new Set();
  let idx = 0;
  for (const { subject, count } of alloc) {
    for (let i = 0; i < count; i++) {
      const g = uniqueQuestion(`${quizId}:${idx}`, subject, examId, used);
      questions.push(withSteps({
        id: `${quizId}:${idx}`, subject, topic: g.topic, kind: 'practice',
        qEn: g.qEn, qHi: g.qHi, optionsEn: g.optionsEn, optionsHi: g.optionsHi,
        answer: g.answer, solutionEn: g.solutionEn, solutionHi: g.solutionHi
      }));
      idx++;
    }
  }
  return { quizId, exam: examId, date: dateStr, questions };
}

export function buildAdaptiveQuiz(examId, topics, dateStr = istDateStr()) {
  const exam = getExam(examId);
  if (!exam || !topics.length) return null;
  const slug = topics.map((t) => encodeURIComponent(t)).join('+');
  const quizId = `${examId}:adaptive:${dateStr}:${slug}`;
  const questions = [];
  const used = new Set();
  for (let i = 0; i < 15; i++) {
    const topic = topics[i % topics.length];
    // Find which subject this topic belongs to (probe the exam's subjects).
    const subject = subjectForTopic(exam, topic);
    const g = uniqueQuestion(`${quizId}:${i}`, subject, examId, used, topic);
    questions.push(withSteps({
      id: `${quizId}:${i}`, subject, topic: g.topic, kind: 'practice',
      qEn: g.qEn, qHi: g.qHi, optionsEn: g.optionsEn, optionsHi: g.optionsHi,
      answer: g.answer, solutionEn: g.solutionEn, solutionHi: g.solutionHi
    }));
  }
  return { quizId, exam: examId, topics, questions };
}

// Heuristic: find the exam subject that can generate a question on `topic`.
import { topicListForSubject } from './generator.js';
export function subjectForTopic(exam, topic) {
  for (const s of exam.subjects) {
    if (topicListForSubject(s.name, exam.id).includes(topic)) return s.name;
  }
  return exam.subjects[0].name;
}

/** Daily current-affairs quiz (10 questions, freshly written bank). */
export function buildCurrentAffairsQuiz(dateStr = istDateStr()) {
  const quizId = `current-affairs:daily:${dateStr}`;
  const used = new Set();
  const questions = Array.from({ length: 10 }, (_, i) => {
    const g = uniqueQuestion(`${quizId}:${i}`, 'Current Affairs', '', used);
    return withSteps({
      id: `${quizId}:${i}`, subject: 'Current Affairs', topic: g.topic, kind: 'practice',
      qEn: g.qEn, qHi: g.qHi, optionsEn: g.optionsEn, optionsHi: g.optionsHi,
      answer: g.answer, solutionEn: g.solutionEn, solutionHi: g.solutionHi
    });
  });
  return { quizId, exam: 'current-affairs', date: dateStr, questions };
}

/** Rebuild any paper/quiz from its id (used for grading + revision). */
export function getQuestionsByTestId(testIdStr) {
  const parts = String(testIdStr).split(':');
  if (parts[0] === 'current-affairs' && parts[1] === 'daily') {
    const quiz = buildCurrentAffairsQuiz(parts[2]);
    return { kind: 'current-affairs', exam: 'current-affairs', questions: quiz.questions };
  }
  if (parts.length >= 3 && parts[1] === 'daily') {
    const [examId, , dateStr] = parts;
    const quiz = buildDailyQuiz(examId, dateStr);
    return quiz ? { kind: 'daily', exam: examId, questions: quiz.questions } : null;
  }
  if (parts.length >= 4 && parts[1] === 'topic') {
    const examId = parts[0];
    const subject = decodeURIComponent(parts[2]);
    const dateStr = parts[3];
    const quiz = buildTopicQuiz(examId, subject, dateStr);
    return quiz ? { kind: 'topic', exam: examId, questions: quiz.questions } : null;
  }
  if (parts.length >= 4 && parts[1] === 'adaptive') {
    const examId = parts[0];
    const dateStr = parts[2];
    const topics = parts[3].split('+').map((t) => decodeURIComponent(t));
    const quiz = buildAdaptiveQuiz(examId, topics, dateStr);
    return quiz ? { kind: 'adaptive', exam: examId, questions: quiz.questions } : null;
  }
  const { examId, type, num } = parseTestId(testIdStr);
  const paper = buildPaper(examId, type, num);
  return paper ? { kind: 'test', exam: examId, questions: paper.questions } : null;
}

export function gradeQuestions(questions, answers, exam) {
  let correct = 0, wrong = 0, skipped = 0;
  const subjectWise = {};
  const detailed = questions.map((qt) => {
    const chosen = answers[qt.id];
    const attempted = chosen !== undefined && chosen !== null && chosen !== '';
    let status = 'skipped';
    if (attempted) {
      if (Number(chosen) === qt.answer) { correct++; status = 'correct'; }
      else { wrong++; status = 'wrong'; }
    } else skipped++;
    const sw = (subjectWise[qt.subject] = subjectWise[qt.subject] || { subject: qt.subject, correct: 0, wrong: 0, total: 0, score: 0 });
    sw.total++;
    if (status === 'correct') sw.correct++;
    if (status === 'wrong') sw.wrong++;
    return { ...qt, chosen: attempted ? Number(chosen) : null, correctAnswer: qt.answer, status };
  });
  const score = Math.round((correct * exam.marksPerQ - wrong * exam.negativeMark) * 100) / 100;
  const maxScore = exam.totalQ * exam.marksPerQ;
  const attempted = correct + wrong;
  for (const sw of Object.values(subjectWise)) {
    sw.score = Math.round((sw.correct * exam.marksPerQ - sw.wrong * exam.negativeMark) * 100) / 100;
    delete sw.wrong;
  }
  const accuracy = attempted ? Math.round((correct / attempted) * 1000) / 10 : 0;
  return {
    score, maxScore, correct, wrong, skipped, accuracy,
    subjectWise: Object.values(subjectWise),
    questions: detailed
  };
}
