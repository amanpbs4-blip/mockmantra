import React, { useEffect, useState } from 'react';
import { getAdaptiveQuiz, getCatalog, getDailyQuiz, getExams, getPlan } from '../api.js';

const CATEGORY_ORDER = ['JEE', 'NEET', 'Railways', 'SSC', 'Banking'];

export default function Dashboard({ user, passActive, passExpiresAt, onLogout, onOpenExam, onStartDaily, onStartAdaptive, cachedTest, onResumeTest, onGo, onNeedPass }) {
  const [catalog, setCatalog] = useState(null);
  const [exams, setExams] = useState([]);
  const [daily, setDaily] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [adaptive, setAdaptive] = useState(null);
  const [adaptiveLoading, setAdaptiveLoading] = useState(false);
  const [adaptiveError, setAdaptiveError] = useState('');
  const [plan, setPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([getCatalog(), getExams()])
      .then(([cat, ex]) => {
        if (!alive) return;
        setCatalog(cat);
        setExams(ex.exams || []);
      })
      .catch((err) => alive && setError(err.message || 'Dashboard load nahi hua.'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  // Daily quiz info (only when pass is active — endpoint needs a pass).
  useEffect(() => {
    if (!passActive) return;
    getDailyQuiz().then(setDaily).catch(() => {});
  }, [passActive]);

  // Adaptive weak-topic practice (needs an active pass) + 7-day plan.
  useEffect(() => {
    if (!passActive) return;
    let alive = true;
    setAdaptiveLoading(true);
    setAdaptiveError('');
    getAdaptiveQuiz()
      .then((q) => alive && setAdaptive(q))
      .catch((err) => alive && setAdaptiveError(err.message || 'Adaptive practice load nahi hui.'))
      .finally(() => alive && setAdaptiveLoading(false));
    return () => { alive = false; };
  }, [passActive]);

  useEffect(() => {
    let alive = true;
    getPlan()
      .then((p) => alive && setPlan(p))
      .catch(() => alive && setPlan(null))
      .finally(() => alive && setPlanLoading(false));
    return () => { alive = false; };
  }, []);

  const targetExam = exams.find((e) => e.id === user?.targetExam);
  const streak = daily?.streak ?? catalog?.streak ?? 0;
  const passText = passActive
    ? `Pass active hai${passExpiresAt ? ' — ' + new Date(passExpiresAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' tak' : ''}`
    : 'Pass active nahi hai — test kholne ke liye ₹10 Day Pass lo.';

  const grouped = CATEGORY_ORDER.map((cat) => ({
    cat,
    list: (catalog?.exams || exams).filter((e) => e.category === cat),
  })).filter((g) => g.list.length > 0);
  (catalog?.exams || exams).forEach((e) => {
    if (!CATEGORY_ORDER.includes(e.category) && !grouped.find((g) => g.cat === e.category)) {
      grouped.push({ cat: e.category, list: (catalog?.exams || exams).filter((x) => x.category === e.category) });
    }
  });

  const startDaily = async () => {
    if (!passActive) return onNeedPass();
    if (daily?.attempted) return;
    try {
      const q = daily || (await getDailyQuiz());
      if (q.attempted) return;
      onStartDaily(q);
    } catch (err) {
      setError(err.message || 'Daily Quiz load nahi hua.');
    }
  };

  const startAdaptive = async () => {
    if (!passActive) return onNeedPass();
    try {
      const q = adaptive || (await getAdaptiveQuiz());
      if (!q.questions || q.questions.length === 0) {
        setAdaptiveError('Adaptive practice ke liye koi question nahi mila.');
        return;
      }
      onStartAdaptive(q);
    } catch (err) {
      setAdaptiveError(err.message || 'Adaptive practice load nahi hui.');
    }
  };

  return (
    <div className="container">
      <div className="hero">
        <h2>Namaste, {user?.name || 'Student'} 🙏</h2>
        <p>
          Target Exam: <span className="gold-text">{targetExam?.name || user?.targetExam || '—'}</span>
        </p>
        <p>{passText}</p>
        {!passActive && (
          <button className="btn btn-gold btn-sm mt" onClick={onNeedPass}>₹10 Day Pass Lo</button>
        )}
      </div>

      {error && <div className="error-box">{error}</div>}

      {loading ? (
        <div aria-busy="true">
          <div className="skeleton" style={{ height: 120 }} />
          <div className="skeleton" style={{ height: 90 }} />
          <div className="skeleton" style={{ height: 90 }} />
          <div className="skeleton" style={{ height: 180 }} />
        </div>
      ) : (
        <>
          {/* Resume an interrupted test (restored from local cache) */}
          {cachedTest && cachedTest.questions && cachedTest.questions.length > 0 && (
            <div className="card" style={{ borderColor: 'var(--gold)' }}>
              <h3 style={{ margin: 0 }}>⏸️ Adhoora Test — Resume Karo</h3>
              <p className="muted" style={{ margin: '4px 0 10px' }}>
                {cachedTest.title} • {Object.keys(cachedTest.answers || {}).length}/{cachedTest.questions.length} answered
                — connection jaane par bhi tumhara test save hai.
              </p>
              <button className="btn btn-gold btn-sm" onClick={onResumeTest}>Test Resume Karo →</button>
            </div>
          )}

          {/* Daily Quiz */}
          <div className="card">
            <div className="row space-between">
              <div>
                <h3 style={{ margin: 0 }}>📝 Aaj ka Daily Quiz</h3>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  10 questions • {targetExam?.name || 'Target exam'} • roz ek naya quiz
                </p>
              </div>
              <div className="center">
                <div className="streak"><span className="flame">🔥</span> {streak}</div>
                <div className="small muted">day streak</div>
              </div>
            </div>
            <div className="row mt">
              {daily?.attempted ? (
                <span className="badge badge-pyq">✓ Aaj ka quiz ho gaya — kal phir aana!</span>
              ) : (
                <button className="btn btn-gold" onClick={startDaily} disabled={!passActive}>
                  {passActive ? 'Daily Quiz Shuru Karo' : 'Pass lo, phir Quiz karo 🔒'}
                </button>
              )}
              <button className="btn btn-outline btn-sm" onClick={() => onGo('topic')}>Topic Practice</button>
              <button className="btn btn-outline btn-sm" onClick={() => onGo('progress')}>Meri Progress</button>
              <button className="btn btn-outline btn-sm" onClick={() => onGo('bookmarks')}>Bookmarks</button>
            </div>
          </div>

          {/* Adaptive weak-topic practice */}
          {passActive && (
            <div className="card">
              <h3 style={{ margin: 0 }}>🎯 Meri Weak Topics Practice</h3>
              {adaptiveLoading ? (
                <div className="mt"><div className="skeleton" style={{ height: 20 }} /><div className="skeleton" style={{ height: 20, marginTop: 8 }} /></div>
              ) : adaptiveError ? (
                <p className="muted mt">{adaptiveError}</p>
              ) : adaptive ? (
                <>
                  <p className="muted" style={{ margin: '4px 0 0' }}>
                    15 questions • sirf tumhare kamzor topics par — har attempt ke baad update hota hai.
                  </p>
                  <div className="row mt" style={{ gap: 6 }}>
                    {(adaptive.topics || []).map((t) => (
                      <span key={t} className="badge badge-gold">{t}</span>
                    ))}
                  </div>
                  <div className="row mt">
                    <button className="btn btn-gold" onClick={startAdaptive}>Weak Topics Practice Shuru Karo</button>
                  </div>
                </>
              ) : null}
            </div>
          )}

          {/* 7-day improvement plan */}
          <div className="card">
            <h3 style={{ margin: 0 }}>📅 7 Din Ka Plan</h3>
            {planLoading ? (
              <div className="mt">
                <div className="skeleton" style={{ height: 56 }} />
                <div className="skeleton" style={{ height: 56, marginTop: 8 }} />
                <div className="skeleton" style={{ height: 56, marginTop: 8 }} />
              </div>
            ) : plan && plan.days && plan.days.length > 0 ? (
              <>
                <p className="muted" style={{ margin: '4px 0 10px' }}>
                  Tumhare kamzor topics aur recent accuracy ke hisaab se — har attempt ke baad plan update hota hai.
                </p>
                {plan.days.map((d) => (
                  <div key={d.day} className="plan-day">
                    <div className="plan-day-num">Day {d.day}</div>
                    <div className="plan-day-body">
                      <div className="plan-day-date">
                        {d.date ? new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : ''}
                        {(d.focus || []).length > 0 && (
                          <span> • Focus: <b>{(d.focus || []).join(', ')}</b></span>
                        )}
                      </div>
                      <ul className="plan-tasks">
                        {(d.tasks || []).map((t, i) => <li key={i}>{t}</li>)}
                      </ul>
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <p className="muted mt">Plan abhi load nahi hua — pehla test do, phir yahan tumhara 7-din ka plan dikhega.</p>
            )}
          </div>

          {/* Exam grid */}
          {grouped.map((g) => (
            <div key={g.cat}>
              <h3 className="cat-heading" data-cat={g.cat}>{g.cat}</h3>
              <div className="grid">
                {g.list.map((ex) => (
                  <button key={ex.id} className="exam-tile" data-cat={ex.category} onClick={() => onOpenExam(ex)}>
                    <div className="cat">{ex.category}</div>
                    <div className="name">{ex.name}</div>
                    <div className="meta">
                      {ex.totalQ} questions • {ex.durationMin} min
                      <br />
                      {ex.subjects ? ex.subjects.map((s) => s.name).join(' • ') : ''}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}

          {grouped.length === 0 && (
            <div className="empty">
              <img className="owl" src="/owl.svg" alt="owl" />
              <p>Koi exam nahi mila. Refresh karke dobara try karo.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
