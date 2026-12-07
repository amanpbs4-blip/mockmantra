import React, { useEffect, useState } from 'react';
import { getAdaptiveQuiz, getCatalog, getDailyQuiz, getExams, getPlan } from '../api.js';
import { getExamLogo } from '../logos.js';

const CATEGORY_ORDER = ['JEE', 'NEET', 'Railways', 'SSC', 'Banking'];

// Home hero journey — layout pattern adapted from Testbook's homepage
// (structure only; all copy below is MockMantra's own, tied to real features).
const JOURNEY = [
  { step: 'Learn', text: 'PYQ topic-weightage map se jaano kis topic se kitne sawaal aate hain.' },
  { step: 'Practice', text: '20 PYQ papers + 20 full mock tests — Hindi ya English mein.' },
  { step: 'Improve', text: 'Har galti ki wajah samjho, weak topics par 7-din ka plan pao.' },
  { step: 'Succeed', text: 'Rank aur progress dekho — exam ke din tak taiyaar raho.' },
];

// Real MockMantra numbers only — no invented users/selections.
const STATS = [
  { value: '16', label: 'Sub-Exams' },
  { value: '640', label: 'Total Tests' },
  { value: '137', label: 'Verified Real PYQs' },
  { value: '₹10/day', label: 'Unlimited Access' },
];

// Our real differentiators — freshly written, not Testbook's wording.
const WHY = [
  {
    icon: '🎯',
    title: 'Kamzor topics, apna plan',
    text: 'Har attempt ke baad tumhare kamzor topics par naye questions aur 7 din ka plan — jo tumhare saath badalta hai.',
  },
  {
    icon: '🔍',
    title: 'Galti ki wajah, sirf number nahi',
    text: 'Har galat answer ke peeche ki wajah samjho, taaki wahi galti exam mein dobara na ho.',
  },
  {
    icon: '🗺️',
    title: 'PYQ weightage map',
    text: 'Verified real PYQs se bana topic map batata hai kis topic se kitne sawaal aate hain — time wahi lagao jahan marks hain.',
  },
  {
    icon: '📶',
    title: 'Kam data mein bhi chale',
    text: 'Halke pages, saved tests aur low-data mode — slow network par bhi tumhari practice rukti nahi.',
  },
];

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
      setAdaptiveError('Adaptive practice load nahi hui.');
    }
  };

  // Per-exam test counts from the catalog when present (20 PYQ + 20 mock),
  // otherwise the documented default.
  const testCounts = (ex) => {
    const tests = ex.tests || [];
    const pyq = tests.filter((t) => t.type === 'pyq').length;
    const mock = tests.filter((t) => t.type === 'mock').length;
    return { pyq: pyq || 20, mock: mock || 20, total: (pyq + mock) || 40 };
  };

  return (
    <div className="container">
      {/* Hero — headline, 4-step journey, real stats strip */}
      <div className="hero">
        <h2>Namaste, {user?.name || 'Student'} 🙏</h2>
        <div className="hero-headline">Exam ki taiyaari, asli PYQ se.</div>
        <p>
          Target Exam: <span className="gold-text">{targetExam?.name || user?.targetExam || '—'}</span>
        </p>
        <p>{passText}</p>
        {!passActive && (
          <button className="btn btn-gold btn-sm mt" onClick={onNeedPass}>₹10 Day Pass Lo</button>
        )}
        <div className="journey">
          {JOURNEY.map((j, i) => (
            <div key={j.step} className="journey-step">
              <div className="journey-num">{i + 1}</div>
              <b>{j.step}</b>
              <span>{j.text}</span>
            </div>
          ))}
        </div>
        <div className="stats-strip">
          {STATS.map((s) => (
            <div key={s.label} className="stat">
              <b>{s.value}</b>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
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

          {/* Popular Test Series — exam cards with official body logos */}
          <div className="series-head">
            <h2>Popular Test Series</h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              Apna exam chuno — har exam mein 20 PYQ papers + 20 full mock tests, Hindi aur English mein.
            </p>
          </div>
          {grouped.map((g) => (
            <div key={g.cat}>
              <h3 className="cat-heading" data-cat={g.cat}>{g.cat}</h3>
              <div className="grid">
                {g.list.map((ex) => {
                  const logo = getExamLogo(ex.id);
                  const counts = testCounts(ex);
                  return (
                    <button key={ex.id} className="exam-tile" data-cat={ex.category} onClick={() => onOpenExam(ex)}>
                      <div className="tile-top">
                        {logo && (
                          <span className="exam-logo">
                            <img src={logo.src} alt={logo.alt} loading="lazy" />
                          </span>
                        )}
                        <span className="cat">{ex.category}</span>
                      </div>
                      <div className="name">{ex.name}</div>
                      <div className="meta">
                        {counts.total} Tests • Hindi + English
                      </div>
                      <div className="tile-breakdown">
                        <div>✓ {counts.pyq} Previous Year Papers</div>
                        <div>✓ {counts.mock} Full Mock Tests</div>
                      </div>
                      <div className="meta">
                        {ex.totalQ} questions • {ex.durationMin} min per test
                        <br />
                        {ex.subjects ? ex.subjects.map((s) => s.name).join(' • ') : ''}
                      </div>
                      <div className="tile-cta">Start Practice →</div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {grouped.length === 0 && (
            <div className="empty">
              <img className="owl" src="/owl.svg" alt="owl" />
              <p>Koi exam nahi mila. Refresh karke dobara try karo.</p>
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

          {/* Why MockMantra — our real differentiators */}
          <div className="series-head">
            <h2>Why MockMantra?</h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              Sirf tests nahi — tumhari taiyaari ko samajhne wala system.
            </p>
          </div>
          <div className="why-grid">
            {WHY.map((w) => (
              <div key={w.title} className="why-item">
                <div className="why-icon">{w.icon}</div>
                <h4>{w.title}</h4>
                <p>{w.text}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
