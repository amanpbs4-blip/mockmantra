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

/** Build a full-length paper. Returns { test, questions } (WITH answers —
 *  the route layer strips answers before sending to the client). */
export function buildPaper(examId, type, num) {
  const exam = getExam(examId);
  if (!exam || (type !== 'pyq' && type !== 'mock') || num < 1 || num > 20) return null;
  const slots = [];
  for (const s of exam.subjects) {
    for (let i = 0; i < s.count; i++) slots.push(s.name);
  }
  const questions = slots.map((subject, i) => {
    const g = generateQuestionFor(`${examId}:${type}:${num}:${i}`, subject, examId);
    return {
      id: `${examId}:${type}:${num}:${i}`,
      subject, topic: g.topic, kind: 'practice',
      qEn: g.qEn, qHi: g.qHi, optionsEn: g.optionsEn, optionsHi: g.optionsHi,
      answer: g.answer, solutionEn: g.solutionEn, solutionHi: g.solutionHi
    };
  });
  if (type === 'pyq') {
    const reals = rotatedRealPyqs(examId, num);
    reals.forEach((r, k) => {
      if (k < questions.length) questions[k] = realToQuestion(r, examId, type, num, k);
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
  const questions = Array.from({ length: 15 }, (_, i) => {
    const g = generateQuestionForTopic(`${quizId}:${i}`, subject, null, examId);
    return {
      id: `${quizId}:${i}`, subject, topic: g.topic, kind: 'practice',
      qEn: g.qEn, qHi: g.qHi, optionsEn: g.optionsEn, optionsHi: g.optionsHi,
      answer: g.answer, solutionEn: g.solutionEn, solutionHi: g.solutionHi
    };
  });
  return { quizId, exam: examId, subject, questions };
}

export function buildDailyQuiz(examId, dateStr = istDateStr()) {
  const exam = getExam(examId);
  if (!exam) return null;
  const quizId = `${examId}:daily:${dateStr}`;
  const alloc = allocateCounts(exam, 10);
  const questions = [];
  let idx = 0;
  for (const { subject, count } of alloc) {
    for (let i = 0; i < count; i++) {
      const g = generateQuestionFor(`${quizId}:${idx}`, subject, examId);
      questions.push({
        id: `${quizId}:${idx}`, subject, topic: g.topic, kind: 'practice',
        qEn: g.qEn, qHi: g.qHi, optionsEn: g.optionsEn, optionsHi: g.optionsHi,
        answer: g.answer, solutionEn: g.solutionEn, solutionHi: g.solutionHi
      });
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
  for (let i = 0; i < 15; i++) {
    const topic = topics[i % topics.length];
    // Find which subject this topic belongs to (probe the exam's subjects).
    const subject = subjectForTopic(exam, topic);
    const g = generateQuestionForTopic(`${quizId}:${i}`, subject, topic, examId);
    questions.push({
      id: `${quizId}:${i}`, subject, topic: g.topic, kind: 'practice',
      qEn: g.qEn, qHi: g.qHi, optionsEn: g.optionsEn, optionsHi: g.optionsHi,
      answer: g.answer, solutionEn: g.solutionEn, solutionHi: g.solutionHi
    });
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

/** Rebuild any paper/quiz from its id (used for grading + revision). */
export function getQuestionsByTestId(testIdStr) {
  const parts = String(testIdStr).split(':');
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
