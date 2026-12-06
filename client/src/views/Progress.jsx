import React, { useEffect, useState } from 'react';
import { getAttempts, getExams, getMistakeStats, getProgress } from '../api.js';

export default function Progress({ onBack, onOpenAttempt }) {
  const [progress, setProgress] = useState(null);
  const [mistakes, setMistakes] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [examNames, setExamNames] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([getProgress(), getAttempts(), getExams(), getMistakeStats().catch(() => null)])
      .then(([p, a, ex, m]) => {
        if (!alive) return;
        setProgress(p);
        setAttempts(a.attempts || []);
        setMistakes(m);
        const map = {};
        (ex.exams || []).forEach((e) => { map[e.id] = e.name; });
        setExamNames(map);
      })
      .catch((err) => alive && setError(err.message || 'Progress load nahi hui.'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  return (
    <div className="container">
      <div className="row space-between mb">
        <h2 style={{ margin: 0, color: 'var(--navy-dark)' }}>📈 Meri Progress</h2>
        <button className="btn btn-outline btn-sm" onClick={onBack}>← Dashboard</button>
      </div>

      {error && <div className="error-box">{error}</div>}

      {loading ? (
        <div className="loading"><img className="owl" src="/owl.svg" alt="loading" /><p>Load ho raha hai…</p></div>
      ) : !progress || progress.totalAttempts === 0 ? (
        <div className="card empty">
          <img className="owl" src="/owl.svg" alt="owl" />
          <p><b>Abhi koi attempt nahi hai.</b></p>
          <p className="small">Pehla mock test ya Daily Quiz do — yahan score trend, accuracy aur kamzor topics dikhenge.</p>
        </div>
      ) : (
        <>
          <div className="card">
            <div className="stat-grid" style={{ marginTop: 0 }}>
              <div className="stat"><div className="v">{progress.totalAttempts}</div><div className="l">Total Attempts</div></div>
              <div className="stat"><div className="v">{progress.avgAccuracy}%</div><div className="l">Average Accuracy</div></div>
              <div className="stat"><div className="v">{(progress.byExam || []).length}</div><div className="l">Exams Tried</div></div>
              <div className="stat"><div className="v">{(progress.weakest || []).length}</div><div className="l">Weak Topics</div></div>
            </div>
          </div>

          {progress.trend && progress.trend.length > 0 && (
            <div className="card">
              <h3>Score Trend (roz ka)</h3>
              {progress.trend.map((t) => {
                const pct = t.maxScore > 0 ? Math.round((t.score / t.maxScore) * 100) : 0;
                return (
                  <div className="bar-row" key={t.date}>
                    <div className="bar-label">
                      <span>{new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                      <span>{t.score}/{t.maxScore} • {t.accuracy}% accuracy</span>
                    </div>
                    <div className="bar-track"><div className="bar-fill" style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
            </div>
          )}

          {progress.weakest && progress.weakest.length > 0 && (
            <div className="card">
              <h3>⚠️ Kamzor Topics — in par zyada practice karo</h3>
              {progress.weakest.map((w) => (
                <div className="bar-row" key={w.subject}>
                  <div className="bar-label">
                    <span>{w.subject}</span>
                    <span>{w.accuracy}% accuracy • {w.total} questions</span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${w.accuracy}%`, background: '#dc2626' }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {mistakes && mistakes.totalTagged > 0 && (
            <div className="card">
              <h3>🧠 Mistake Pattern — galtiyan kis wajah se hui?</h3>
              <p className="muted" style={{ margin: '0 0 10px' }}>
                {mistakes.totalTagged} galat questions tag kiye gaye hain (Analysis screen se).
              </p>
              {(mistakes.byReason || []).map((r) => (
                <div className="bar-row" key={r.reason}>
                  <div className="bar-label">
                    <span>{r.label}</span>
                    <span>{r.count} • {r.pct}%</span>
                  </div>
                  <div className="bar-track"><div className="bar-fill" style={{ width: `${r.pct}%` }} /></div>
                </div>
              ))}
              {mistakes.trend && mistakes.trend.length > 0 && (
                <>
                  <h3 className="mt">Roz ka Trend</h3>
                  {mistakes.trend.map((t) => (
                    <div className="bar-row" key={t.date}>
                      <div className="bar-label">
                        <span>{new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                        <span>
                          Concept {t.concept || 0} • Silly {t.silly || 0} • Time {t.time || 0} • Guess {t.guess || 0}
                        </span>
                      </div>
                    </div>
                  ))}
                </>
              )}
              {mistakes.byTopic && mistakes.byTopic.length > 0 && (
                <>
                  <h3 className="mt">Topic-wise Breakdown</h3>
                  {mistakes.byTopic.map((bt) => (
                    <div className="list-item" key={`${bt.subject}-${bt.topic}`}>
                      <div className="row space-between">
                        <span><b>{bt.topic}</b> <span className="muted small">• {bt.subject}</span></span>
                        <span className="small">
                          Concept {bt.concept} • Silly {bt.silly} • Time {bt.time} • Guess {bt.guess}
                        </span>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {progress.byExam && progress.byExam.length > 0 && (
            <div className="card">
              <h3>Exam-wise Stats</h3>
              {progress.byExam.map((b) => (
                <div className="row space-between list-item" key={b.exam} style={{ marginBottom: 8 }}>
                  <span><b>{examNames[b.exam] || b.exam}</b></span>
                  <span className="muted small">{b.attempts} attempts • {b.avgAccuracy}% avg accuracy</span>
                </div>
              ))}
            </div>
          )}

          {attempts.length > 0 && (
            <div className="card">
              <h3>Recent Attempts</h3>
              {attempts.slice(0, 10).map((a) => (
                <button
                  key={a.id}
                  className="list-item"
                  style={{ display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer' }}
                  onClick={() => onOpenAttempt && onOpenAttempt(a.id)}
                >
                  <div className="row space-between">
                    <span><b>{examNames[a.exam] || a.exam}</b> <span className="muted small">• {a.kind} • {a.testId}</span></span>
                    <span><b>{a.score}/{a.maxScore}</b> <span className="muted small">({a.accuracy}%)</span></span>
                  </div>
                  <div className="small muted">{a.createdAt ? new Date(a.createdAt).toLocaleString('en-IN') : ''} — analysis dekhne ke liye tap karo</div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
