import React, { useEffect, useState } from 'react';
import { addBookmark, getRevision, qOptions, qSolution, qText, saveMistakeReasons } from '../api.js';

const LETTERS = ['A', 'B', 'C', 'D'];

const MISTAKE_REASONS = [
  { key: 'concept', label: 'Concept not clear' },
  { key: 'silly', label: 'Silly mistake' },
  { key: 'time', label: 'Ran out of time' },
  { key: 'guess', label: 'Guessed the answer' },
];

// Deterministic confetti pieces (no random on every render).
const CONFETTI = Array.from({ length: 24 }, (_, i) => ({
  left: (i * 37 + 5) % 100,
  delay: ((i * 7) % 10) / 10,
  color: ['#0e7c86', '#16a34a', '#14406b', '#d9a441', '#5fd3dc'][i % 5],
  size: 6 + (i % 3) * 3,
}));

// Analysis screen. Props: analysis (submit/GET response), lang, onLangChange,
// onRevise(analysis) — parent loads revision questions, onBack
export default function Analysis({ analysis, lang, onLangChange, onRevise, onBack }) {
  const [bookmarked, setBookmarked] = useState(new Set());
  const [bmBusy, setBmBusy] = useState({});
  const [revBusy, setRevBusy] = useState(false);
  const [revError, setRevError] = useState('');
  // Mistake reasons: { questionId: 'concept' | 'silly' | 'time' | 'guess' }
  const [reasons, setReasons] = useState({});
  const [reasonSaving, setReasonSaving] = useState({});
  const [reasonSaved, setReasonSaved] = useState({});

  // Animated score count-up on the result screen.
  const [displayScore, setDisplayScore] = useState(0);
  useEffect(() => {
    const target = analysis?.score || 0;
    const start = performance.now();
    const dur = 900;
    let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      setDisplayScore(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [analysis?.attemptId, analysis?.score]);

  const tagReason = async (qId, reason) => {
    const next = { ...reasons, [qId]: reason };
    setReasons(next);
    setReasonSaving((p) => ({ ...p, [qId]: true }));
    try {
      await saveMistakeReasons(analysis.attemptId, next);
      setReasonSaved((p) => ({ ...p, [qId]: true }));
    } catch (err) {
      alert(err.message || 'Could not save the reason. Please try again.');
    } finally {
      setReasonSaving((p) => ({ ...p, [qId]: false }));
    }
  };

  if (!analysis) return null;
  const qs = analysis.questions || [];
  const wrongQs = qs.filter((q) => q.chosen !== undefined && q.chosen !== null && q.chosen !== q.correctAnswer);

  const bookmarkQ = async (q) => {
    if (bookmarked.has(q.id)) return;
    setBmBusy((p) => ({ ...p, [q.id]: true }));
    try {
      await addBookmark(q);
      setBookmarked((prev) => new Set(prev).add(q.id));
    } catch (err) {
      alert(err.message || 'Could not save the bookmark.');
    } finally {
      setBmBusy((p) => ({ ...p, [q.id]: false }));
    }
  };

  const startRevision = async () => {
    if (wrongQs.length === 0) return;
    setRevBusy(true);
    setRevError('');
    try {
      const rev = await getRevision(analysis.attemptId);
      onRevise(rev, analysis);
    } catch (err) {
      setRevError(err.message || 'Could not load the revision questions.');
    } finally {
      setRevBusy(false);
    }
  };

  const verdict = (q) => {
    if (q.chosen === undefined || q.chosen === null) return { cls: 'skipped', label: 'Skipped' };
    return q.chosen === q.correctAnswer
      ? { cls: 'correct', label: '✓ Correct' }
      : { cls: 'wrong', label: '✗ Wrong' };
  };

  return (
    <div className="container">
      <div className="card score-hero">
        <div className="confetti" aria-hidden="true">
          {CONFETTI.map((c, i) => (
            <span
              key={i}
              className="confetti-piece"
              style={{ left: `${c.left}%`, background: c.color, width: c.size, height: c.size * 0.6, animationDelay: `${c.delay}s` }}
            />
          ))}
        </div>
        <img className="owl owl-celebrate" src="/owl.svg" alt="MockMantra owl" />
        <h2 style={{ margin: '0 0 4px' }}>Test Analysis</h2>
        <div className="big">
          {displayScore} <span>/ {analysis.maxScore} marks</span>
        </div>
        <p className="muted" style={{ margin: '6px 0 0' }}>
          Accuracy: <b>{analysis.accuracy}%</b>
          {analysis.rank !== undefined && (
            <> • Rank: <b>#{analysis.rank}</b> / {analysis.totalAttempts} attempts</>
          )}
          {analysis.percentile !== undefined && (
            <> • Percentile: <b>{analysis.percentile}</b></>
          )}
        </p>
        <div className="stat-grid">
          <div className="stat"><div className="v" style={{ color: 'var(--green)' }}>{analysis.correct}</div><div className="l">Correct</div></div>
          <div className="stat"><div className="v" style={{ color: 'var(--red)' }}>{analysis.wrong}</div><div className="l">Wrong</div></div>
          <div className="stat"><div className="v">{analysis.skipped}</div><div className="l">Skipped</div></div>
          <div className="stat"><div className="v">{analysis.accuracy}%</div><div className="l">Accuracy</div></div>
        </div>
        <div className="row mt" style={{ justifyContent: 'center' }}>
          <div className="lang-toggle" style={{ borderColor: 'var(--navy)' }}>
            <button className={lang === 'en' ? 'active' : ''} onClick={() => onLangChange('en')} style={{ color: lang === 'en' ? 'var(--navy-dark)' : 'var(--text)' }}>EN</button>
            <button className={lang === 'hi' ? 'active' : ''} onClick={() => onLangChange('hi')} style={{ color: lang === 'hi' ? 'var(--navy-dark)' : 'var(--text)' }}>हिंदी</button>
          </div>
          {wrongQs.length > 0 && (
            <button className="btn btn-gold btn-sm" onClick={startRevision} disabled={revBusy}>
              {revBusy ? 'Loading…' : `Revise Wrong Questions (${wrongQs.length})`}
            </button>
          )}
          <button className="btn btn-outline btn-sm" onClick={onBack}>Dashboard</button>
        </div>
        {revError && <div className="error-box mt">{revError}</div>}
      </div>

      {analysis.subjectWise && analysis.subjectWise.length > 0 && (
        <div className="card">
          <h3>Subject-wise Performance</h3>
          {analysis.subjectWise.map((s) => {
            const pct = s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0;
            return (
              <div className="bar-row" key={s.subject}>
                <div className="bar-label">
                  <span>{s.subject}</span>
                  <span>{s.correct}/{s.total} • {pct}%{s.score !== undefined ? ` • ${s.score} marks` : ''}</span>
                </div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>
      )}

      <div className="card">
        <h3>Question-by-Question Review</h3>
        {qs.length === 0 && <p className="muted">No questions found for review.</p>}
        {qs.map((q, i) => {
          const v = verdict(q);
          const sol = qSolution(q, lang);
          return (
            <div className="review-q" key={q.id || i}>
              <div className="row space-between">
                <div>
                  <span className="badge badge-practice">{q.subject}</span>
                  {q.topic && <span className="badge badge-gold">{q.topic}</span>}
                  <span className={q.kind === 'pyq' ? 'badge badge-pyq' : 'badge badge-practice'}>
                    {q.kind === 'pyq' ? `Real PYQ${q.year ? ' • ' + q.year : ''}${q.shift ? ' • ' + q.shift : ''}${q.source ? ' • ' + q.source : ''}` : 'Practice'}
                  </span>
                </div>
                <span className={`verdict ${v.cls}`}>{v.label}</span>
              </div>
              <p className="q-text">Q{i + 1}. {qText(q, lang)}</p>
              <div>
                {qOptions(q, lang).map((opt, oi) => {
                  const cls = oi === q.correctAnswer ? 'correct' : oi === q.chosen ? 'wrong-pick' : '';
                  return (
                    <div key={oi} className={`option ${cls}`} style={{ cursor: 'default' }}>
                      <span className="letter">{LETTERS[oi]}</span>
                      <span>{opt}{oi === q.correctAnswer ? ' ✓ (Correct answer)' : ''}{oi === q.chosen && oi !== q.correctAnswer ? ' — your answer' : ''}</span>
                    </div>
                  );
                })}
              </div>
              {sol && (
                <div className="solution"><b>Step-by-Step Solution:</b>{'\n'}{sol}</div>
              )}
              {v.cls === 'wrong' && (
                <div className="mistake-tags">
                  <span className="mistake-tags-label">Why did this go wrong? {reasonSaved[q.id] ? <span className="saved-tick">✓ Saved</span> : ''}</span>
                  <div className="row" style={{ gap: 6 }}>
                    {MISTAKE_REASONS.map((r) => (
                      <button
                        key={r.key}
                        className={`reason-tag ${reasons[q.id] === r.key ? 'selected' : ''}`}
                        onClick={() => tagReason(q.id, r.key)}
                        disabled={reasonSaving[q.id]}
                        aria-pressed={reasons[q.id] === r.key}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button
                className="btn btn-outline btn-sm mt"
                onClick={() => bookmarkQ(q)}
                disabled={bookmarked.has(q.id) || bmBusy[q.id]}
              >
                {bookmarked.has(q.id) ? '✓ Bookmarked' : bmBusy[q.id] ? 'Saving…' : '🔖 Bookmark'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
