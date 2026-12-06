// MockMantra API client — typed fetch wrapper over the contract in
// server/API.md. Base '/api' (Vite proxies to http://localhost:5000).
// Token lives in localStorage under 'mm_token'.

const BASE = '/api';
const TOKEN_KEY = 'mm_token';

// Low-data / offline keys (shared by App + TestScreen).
export const TEST_CACHE_KEY = 'mm_test_cache';
export const PENDING_SUBMIT_KEY = 'mm_pending_submit';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new ApiError(0, 'Server se connect nahi ho pa raha. Internet / backend check karo.');
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    const msg = data.error || data.message || `Request failed (${res.status})`;
    if (res.status === 401) {
      // Session dead — clear token and let the app route back to login.
      setToken(null);
      window.dispatchEvent(new CustomEvent('mm:unauthorized'));
    }
    throw new ApiError(res.status, msg);
  }
  return data;
}

// ---- Auth ----
export const requestOtp = (phone) =>
  request('/auth/request-otp', { method: 'POST', body: { phone } });

export const verifyOtp = (phone, otp) =>
  request('/auth/verify-otp', { method: 'POST', body: { phone, otp } });

export const getSession = () => request('/auth/session', { auth: true });

export const logout = () => request('/auth/logout', { method: 'POST', auth: true });

// ---- Profile ----
export const saveProfile = ({ name, email, targetExam }) =>
  request('/profile', { method: 'POST', auth: true, body: { name, email, targetExam } });

// ---- Exams & catalogue ----
export const getExams = () => request('/exams');

export const getCatalog = () => request('/catalog', { auth: true });

// ---- Tests ----
export const getTest = (exam, type, num) =>
  request(`/tests/${encodeURIComponent(exam)}/${encodeURIComponent(type)}/${num}`, { auth: true });

// ---- Attempts & analysis ----
export const submitAttempt = ({ testId, kind, answers, timeTakenSec, parentAttemptId }) => {
  const body = { testId, kind, answers, timeTakenSec };
  if (parentAttemptId) body.parentAttemptId = parentAttemptId;
  return request('/attempts/submit', { method: 'POST', auth: true, body });
};

export const getAttempts = () => request('/attempts', { auth: true });

export const getAttempt = (id) => request(`/attempts/${id}`, { auth: true });

export const getRevision = (id) => request(`/attempts/${id}/revision`, { auth: true });

// ---- Bookmarks ----
export const addBookmark = (question) =>
  request('/bookmarks', { method: 'POST', auth: true, body: { question } });

export const getBookmarks = () => request('/bookmarks', { auth: true });

export const deleteBookmark = (id) =>
  request(`/bookmarks/${id}`, { method: 'DELETE', auth: true });

// ---- Quizzes ----
export const getTopicQuiz = (exam, subject) =>
  request(`/quiz/topic?exam=${encodeURIComponent(exam)}&subject=${encodeURIComponent(subject)}`, { auth: true });

export const getDailyQuiz = () => request('/quiz/daily', { auth: true });

// ---- Progress ----
export const getProgress = () => request('/progress', { auth: true });

// ---- Differentiators (see server/API.md "Differentiators") ----
export const saveMistakeReasons = (attemptId, reasons) =>
  request(`/attempts/${encodeURIComponent(attemptId)}/mistake-reasons`, {
    method: 'POST', auth: true, body: { reasons },
  });

export const getMistakeStats = () => request('/progress/mistakes', { auth: true });

export const getAdaptiveQuiz = (exam) =>
  request(`/practice/adaptive${exam ? `?exam=${encodeURIComponent(exam)}` : ''}`, { auth: true });

export const getPlan = () => request('/plan', { auth: true });

export const getWeightage = (examId) =>
  request(`/exams/${encodeURIComponent(examId)}/weightage`, { auth: true });

// ---- Payments / day pass ----
export const createOrder = () =>
  request('/payments/create-order', { method: 'POST', auth: true, body: {} });

export const activatePass = (method, paymentId, orderId) => {
  const body = { method };
  if (paymentId) body.paymentId = paymentId;
  if (orderId) body.orderId = orderId;
  return request('/pass/activate', { method: 'POST', auth: true, body });
};

export const getPassStatus = () => request('/pass/status', { auth: true });

// ---- Language helpers (questions/options/solutions come bilingual) ----
export const qText = (q, lang) => (lang === 'hi' && q.qHi ? q.qHi : q.qEn);
export const qOptions = (q, lang) =>
  lang === 'hi' && q.optionsHi && q.optionsHi.length === 4 ? q.optionsHi : q.optionsEn;
export const qSolution = (q, lang) =>
  lang === 'hi' && q.solutionHi ? q.solutionHi : q.solutionEn || '';
