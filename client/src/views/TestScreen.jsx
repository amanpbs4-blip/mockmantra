import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../i18n.js';
import { ApiError, PENDING_SUBMIT_KEY, TEST_CACHE_KEY, qOptions, qText, submitAttempt } from '../api.js';

const LETTERS = ['A', 'B', 'C', 'D'];

function fmtTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

// Generic test/quiz runner. Props:
//  title, questions (no answers), durationMin, kind ('test'|'daily'|'topic'|'revision'|'adaptive'),
//  testId, parentAttemptId, lang, onLangChange, onSubmit(analysis), onExit
//  initialAnswers / initialIdx / initialRemaining — resume an interrupted
//  test from the localStorage cache.
export default function TestScreen({ title, questions, durationMin, kind, testId, parentAttemptId, lang, onLangChange, onSubmit, onExit, initialAnswers, initialIdx, initialRemaining }) {
  const totalSec = (durationMin || 30) * 60;
  const [remaining, setRemaining] = useState(
    initialRemaining != null && initialRemaining > 0 && initialRemaining <= totalSec ? initialRemaining : totalSec
  );
  const [idx, setIdx] = useState(initialIdx || 0);
  const [answers, setAnswers] = useState(initialAnswers || {});
  const [marked, setMarked] = useState(new Set());
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  // Offline submit: answers are kept locally and auto-retried when online.
  const [offlinePending, setOfflinePending] = useState(false);
  const pendingRef = useRef(null);
  const startRef = useRef(Date.now());
  const submittedRef = useRef(false);

  // ---- Offline cache: the open test survives a dropped connection / reload.
  const cacheValidRef = useRef(true);
  const writeCache = () => {
    if (!cacheValidRef.current) return;
    try {
      localStorage.setItem(TEST_CACHE_KEY, JSON.stringify({
        testId, title, questions, durationMin, kind,
        parentAttemptId: parentAttemptId || null,
        answers, idx, remaining,
      }));
    } catch { /* storage full / unavailable — test still works in memory */ }
  };

  // Cache on every answer / navigation change…
  useEffect(() => { writeCache(); }, [answers, idx]); // eslint-disable-line react-hooks/exhaustive-deps
  // …and refresh the saved remaining time every 10s + on unmount.
  const writeCacheRef = useRef(writeCache);
  writeCacheRef.current = writeCache;
  useEffect(() => {
    const t = setInterval(() => writeCacheRef.current(), 10000);
    return () => { clearInterval(t); writeCacheRef.current(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const clearCache = () => {
    cacheValidRef.current = false;
    try { localStorage.removeItem(TEST_CACHE_KEY); } catch { /* ignore */ }
  };
  const clearPending = () => {
    try { localStorage.removeItem(PENDING_SUBMIT_KEY); } catch { /* ignore */ }
    pendingRef.current = null;
  };

  const attemptSubmit = async (payload) => {
    const analysis = await submitAttempt(payload);
    clearCache();
    clearPending();
    setOfflinePending(false);
    onSubmit(analysis);
  };

  const submit = async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setError('');
    const timeTakenSec = Math.round((Date.now() - startRef.current) / 1000);
    const payload = { testId, kind, answers, timeTakenSec, parentAttemptId };
    try {
      await attemptSubmit(payload);
    } catch (err) {
      const isNetwork = err instanceof ApiError && err.status === 0;
      submittedRef.current = false;
      setSubmitting(false);
      setConfirming(false);
      if (isNetwork) {
        // Keep the answers safe locally; auto-retry when back online.
        pendingRef.current = payload;
        try { localStorage.setItem(PENDING_SUBMIT_KEY, JSON.stringify(payload)); } catch { /* ignore */ }
        setOfflinePending(true);
      } else {
        setError(err.message || 'Could not submit. Please try again.');
      }
    }
  };

  const retrySubmit = async () => {
    if (!pendingRef.current || submitting) return;
    setSubmitting(true);
    setError('');
    const payload = {
      ...pendingRef.current,
      timeTakenSec: Math.round((Date.now() - startRef.current) / 1000),
    };
    try {
      await attemptSubmit(payload);
    } catch (err) {
      setSubmitting(false);
      if (!(err instanceof ApiError && err.status === 0)) {
        setOfflinePending(false);
        setError(err.message || 'Could not submit. Please try again.');
      }
      // Still offline — stay in the pending state, retry later.
    }
  };

  // Auto-retry the pending submit the moment the connection comes back.
  useEffect(() => {
    const onOnline = () => { if (pendingRef.current) retrySubmit(); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // If a submit was left pending (e.g. page reloaded while offline), pick it up.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PENDING_SUBMIT_KEY) || 'null');
      if (saved && saved.testId === testId) {
        pendingRef.current = saved;
        setOfflinePending(true);
        retrySubmit();
      }
    } catch { /* ignore */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving deliberately: drop the cached test, but keep a pending offline
  // submit so it can still be retried (resume card will reappear).
  const exitTest = () => {
    if (!pendingRef.current) clearCache();
    onExit();
  };

  // Countdown — auto-submit at 0.
  useEffect(() => {
    const t = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          clearInterval(t);
          submit();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Submit confirmation: Esc closes, background scroll locked while open.
  useEffect(() => {
    if (!confirming) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && !submitting) setConfirming(false); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [confirming, submitting]);

  const q = questions[idx];
  const answeredCount = Object.keys(answers).length;
  const counts = useMemo(
    () => ({
      answered: answeredCount,
      marked: marked.size,
      unvisited: questions.length - answeredCount,
    }),
    [answeredCount, marked.size, questions.length]
  );

  if (!q) {
    return (
      <div className="container narrow">
        <div className="empty">
          <img className="owl" src="/owl.svg" alt="owl" />
          <p>No questions were found in this test.</p>
          <button className="btn" onClick={onExit}>Go Back</button>
        </div>
      </div>
    );
  }

  const toggleMark = () => {
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const kindBadge = (qq) =>
    qq.kind === 'pyq'
      ? `Real PYQ${qq.year ? ' • ' + qq.year : ''}${qq.shift ? ' • ' + qq.shift : ''}${qq.source ? ' • ' + qq.source : ''}`
      : 'Practice — PYQ pattern';

  return (
    <div className="container">
      <div className="card" style={{ padding: '12px 16px' }}>
        <div className="row space-between">
          <div>
            <b style={{ color: 'var(--navy-dark)' }}>{title}</b>
            <div className="small muted">
              Question {idx + 1} / {questions.length} • {answeredCount} answered • {counts.marked} marked
            </div>
          </div>
          <div className="row">
            <div className="lang-toggle" style={{ borderColor: 'var(--navy)' }}>
              <button className={lang === 'en' ? 'active' : ''} onClick={() => onLangChange('en')} style={{ color: lang === 'en' ? 'var(--navy-dark)' : 'var(--text)' }}>EN</button>
              <button className={lang === 'hi' ? 'active' : ''} onClick={() => onLangChange('hi')} style={{ color: lang === 'hi' ? 'var(--navy-dark)' : 'var(--text)' }}>हिंदी</button>
            </div>
            <span className={`timer ${remaining < 300 ? 'low' : ''}`}>⏱ {fmtTime(remaining)}</span>
          </div>
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}

      {offlinePending && (
        <div className="info-box offline-banner">
          📶 <b>Offline — answers saved, will submit when online.</b>
          <span className="muted"> Your answers are safe on this device. The test will submit automatically when the connection returns.</span>
          <div className="mt">
            <button className="btn btn-gold btn-sm" onClick={retrySubmit} disabled={submitting}>
              {submitting ? 'Submitting…' : 'Retry Submit Now'}
            </button>
          </div>
        </div>
      )}

      <div className="test-layout">
        <div className="test-main card">
          <div>
            <span className="badge badge-practice">{q.subject}</span>
            {q.topic && <span className="badge badge-gold">{q.topic}</span>}
            <span className={q.kind === 'pyq' ? 'badge badge-pyq' : 'badge badge-practice'}>{kindBadge(q)}</span>
          </div>
          <p className="q-text">Q{idx + 1}. {qText(q, lang)}</p>
          <div>
            {qOptions(q, lang).map((opt, i) => (
              <button
                key={i}
                className={`option ${answers[q.id] === i ? 'selected' : ''}`}
                onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: i }))}
              >
                <span className="letter">{LETTERS[i]}</span>
                <span>{opt}</span>
              </button>
            ))}
          </div>
          <div className="row space-between mt">
            <button className="btn btn-outline btn-sm" onClick={toggleMark}>
              {marked.has(idx) ? '★ Marked — Remove' : '☆ Mark for Review'}
            </button>
            <div className="row">
              <button className="btn btn-outline btn-sm" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
                ← Previous
              </button>
              {idx < questions.length - 1 ? (
                <button className="btn btn-sm" onClick={() => setIdx(idx + 1)}>Next →</button>
              ) : (
                <button className="btn btn-gold btn-sm" onClick={() => setConfirming(true)}>Submit Test</button>
              )}
            </div>
          </div>
          {idx < questions.length - 1 && (
            <button className="btn btn-gold btn-block mt" onClick={() => setConfirming(true)}>
              Submit Test
            </button>
          )}
        </div>

        <div className="card palette-card">
          <h3>Question Palette</h3>
          <div className="palette">
            {questions.map((qq, i) => {
              const cls = [
                answers[qq.id] !== undefined ? 'answered' : '',
                marked.has(i) ? 'marked' : '',
                i === idx ? 'current' : '',
              ].join(' ');
              return (
                <button key={qq.id || i} className={cls} onClick={() => setIdx(i)}>
                  {i + 1}
                </button>
              );
            })}
          </div>
          <div className="palette-legend">
            <span><span className="dot" style={{ background: 'var(--green)' }} />Answered ({counts.answered})</span>
            <span><span className="dot" style={{ background: 'var(--purple)' }} />Marked ({counts.marked})</span>
            <span><span className="dot" style={{ background: '#cbd5e1' }} />Not answered</span>
          </div>
          <button className="btn btn-outline btn-block mt" onClick={exitTest}>Leave Test (without submitting)</button>
          <p className="small muted mt">The test will auto-submit when the time runs out.</p>
        </div>
      </div>

      {confirming && createPortal(
        <div
          className="confirm-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={t(lang, 'submitTitle')}
          onClick={() => { if (!submitting) setConfirming(false); }}
        >
          <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
            <h3>{t(lang, 'submitTitle')}</h3>
            <p>
              {t(lang, 'answered')}: <b>{counts.answered}</b> / {questions.length}
              <br />
              {t(lang, 'notAnswered')}: <b>{questions.length - counts.answered}</b>
              <br />
              {t(lang, 'markedReview')}: <b>{counts.marked}</b>
            </p>
            <p className="muted small">{t(lang, 'submitNote')}</p>
            <div className="row">
              <button className="btn btn-gold" onClick={submit} disabled={submitting} autoFocus>
                {submitting ? t(lang, 'submitting') : t(lang, 'yesSubmit')}
              </button>
              <button className="btn btn-outline" onClick={() => setConfirming(false)} disabled={submitting}>{t(lang, 'goBack')}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
