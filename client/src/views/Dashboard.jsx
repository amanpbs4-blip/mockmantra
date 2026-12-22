import React, { useEffect, useState } from 'react';
import { getAdaptiveQuiz, getCatalog, getDailyQuiz, getExams, getPlan } from '../api.js';
import { getExamLogo } from '../logos.js';
import { CATEGORY_ORDER, groupExams } from './Profile.jsx';

const JOURNEY = [
  { step: 'Learn', text: 'See the PYQ topic-weightage map and know which topics carry the most marks.' },
  { step: 'Practice', text: 'Previous year papers and full mock tests in Hindi and English.' },
  { step: 'Improve', text: 'Understand why each answer went wrong and follow a 7-day weak-topic plan.' },
  { step: 'Succeed', text: 'Track your rank, accuracy and progress right up to exam day.' },
];

const WHY = [
  {
    icon: '🎯',
    title: 'Weak topics, your own plan',
    text: 'After every attempt, new questions and a 7-day plan built around your weak topics.',
  },
  {
    icon: '🔍',
    title: 'The reason behind every mistake',
    text: 'Tag why an answer went wrong, so the same mistake does not repeat in the exam hall.',
  },
  {
    icon: '🗺️',
    title: 'PYQ weightage map',
    text: 'A topic map built from verified real PYQs shows where the questions actually come from.',
  },
  {
    icon: '📶',
    title: 'Works on low data',
    text: 'Light pages, saved tests and a low-data mode keep your practice going on slow networks.',
  },
];

export default function Dashboard({ user, passActive, passExpiresAt, onOpenExam, onStartDaily, onStartAdaptive, cachedTest, onResumeTest, onGo, onNeedPass }) {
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
  // Home shows the target exam first; "View all exams" opens everything.
  const [showAll, setShowAll] = useState(false);
  const [category, setCategory] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.all([getCatalog(), getExams()])
      .then(([cat, ex]) => {
        if (!alive) return;
        setCatalog(cat);
        setExams(ex.exams || []);
      })
      .catch((err) => alive && setError(err.message || 'Could not load the dashboard.'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!passActive) return;
    getDailyQuiz().then(setDaily).catch(() => {});
  }, [passActive]);

  useEffect(() => {
    if (!passActive) return;
    let alive = true;
    setAdaptiveLoading(true);
    setAdaptiveError('');
    getAdaptiveQuiz()
      .then((q) => alive && setAdaptive(q))
      .catch((err) => alive && setAdaptiveError(err.message || 'Could not load adaptive practice.'))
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

  const allExams = catalog?.exams || exams;
  const targetExam = allExams.find((e) => e.id === user?.targetExam);
  const targetCategory = targetExam?.category || '';
  const activeCategory = category || targetCategory;
  const streak = daily?.streak ?? catalog?.streak ?? 0;
  const passText = passActive
    ? `Pass active${passExpiresAt ? ' — valid till ' + new Date(passExpiresAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}`
    : 'Free plan: one test in every exam is open. Unlock everything from ₹9.';

  const stats = [
    { value: String(allExams.length || 22), label: 'Sub-Exams' },
    { value: String((allExams.length || 22) * 40), label: 'Total Tests' },
    { value: '137', label: 'Verified Real PYQs' },
    { value: '₹9', label: 'Pass Starts At' },
  ];

  // Visible exam groups: target category only, unless viewing all / a
  // category was picked from the dropdown.
  const groupedAll = groupExams(allExams);
  const grouped = showAll
    ? groupedAll
    : groupedAll.filter((g) => g.cat === activeCategory);

  const startDaily = async () => {
    if (!passActive) return onNeedPass();
    if (daily?.attempted) return;
    try {
      const q = daily || (await getDailyQuiz());
      if (q.attempted) return;
      onStartDaily(q);
    } catch (err) {
      setError(err.message || 'Could not load the Daily Quiz.');
    }
  };

  const startAdaptive = async () => {
    if (!passActive) return onNeedPass();
    try {
      const q = adaptive || (await getAdaptiveQuiz());
      if (!q.questions || q.questions.length === 0) {
        setAdaptiveError('No questions found for adaptive practice yet.');
        return;
      }
      onStartAdaptive(q);
    } catch (err) {
      setAdaptiveError('Could not load adaptive practice.');
    }
  };

  const testCounts = (ex) => {
    const tests = ex.tests || [];
    const pyq = tests.filter((t) => t.type === 'pyq').length;
    const mock = tests.filter((t) => t.type === 'mock').length;
    return { pyq: pyq || 20, mock: mock || 20, total: (pyq + mock) || 40 };
  };

  return (
    <div className="container">
      <div className="hero">
        <h2>Hello, {user?.name || 'Student'} 👋</h2>
        <div className="hero-headline">Exam preparation with real previous year papers.</div>
        <p>
          Target Exam: <span className="gold-text">{targetExam?.name || user?.targetExam || '—'}</span>
        </p>
        <p>{passText}</p>
        {!passActive && (
          <button className="btn btn-gold btn-sm mt" onClick={onNeedPass}>View Plans — from ₹9</button>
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
          {stats.map((s) => (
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
          {cachedTest && cachedTest.questions && cachedTest.questions.length > 0 && (
            <div className="card" style={{ borderColor: 'var(--gold)' }}>
              <h3 style={{ margin: 0 }}>⏸️ Unfinished Test — Resume</h3>
              <p className="muted" style={{ margin: '4px 0 10px' }}>
                {cachedTest.title} • {Object.keys(cachedTest.answers || {}).length}/{cachedTest.questions.length} answered
                — your test is saved even if the connection dropped.
              </p>
              <button className="btn btn-gold btn-sm" onClick={onResumeTest}>Resume Test →</button>
            </div>
          )}

          <div className="series-head">
            <h2>{showAll ? 'All Test Series' : `${activeCategory || 'Your Exam'} Test Series`}</h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {showAll
                ? 'Every exam on MockMantra — pick one to see its papers and mock tests.'
                : `Showing your target exam (${targetCategory}) first. Mock Test 1 is free in every exam.`}
            </p>
          </div>

          {/* Exam dropdown: category first, then its sub-exams below */}
          <div className="card cat-picker">
            <div className="field">
              <label htmlFor="dash-category">Select Exam</label>
              <select
                id="dash-category"
                value={showAll ? '' : activeCategory}
                onChange={(e) => {
                  if (!e.target.value) { setShowAll(true); setCategory(''); }
                  else { setShowAll(false); setCategory(e.target.value); }
                }}
              >
                <option value="">View All Exams</option>
                {CATEGORY_ORDER.filter((cat) => allExams.some((e) => e.category === cat)).map((cat) => (
                  <option key={cat} value={cat}>{cat}{cat === targetCategory ? ' (Your Target)' : ''}</option>
                ))}
              </select>
            </div>
            {!showAll && activeCategory && (
              <div className="subexam-row">
                {allExams.filter((e) => e.category === activeCategory).map((ex) => (
                  <button
                    key={ex.id}
                    className={`subexam-chip ${ex.id === user?.targetExam ? 'active' : ''}`}
                    onClick={() => onOpenExam(ex)}
                  >
                    {ex.name}
                  </button>
                ))}
              </div>
            )}
            <div className="row mt">
              {showAll ? (
                <button className="btn btn-outline btn-sm" onClick={() => { setShowAll(false); setCategory(targetCategory); }}>
                  Show My Target Exam Only
                </button>
              ) : (
                <button className="btn btn-outline btn-sm" onClick={() => setShowAll(true)}>
                  View All Exams
                </button>
              )}
              <button className="btn btn-outline btn-sm" onClick={() => onGo('current-affairs')}>📰 Current Affairs & Notes</button>
              <button className="btn btn-outline btn-sm" onClick={() => onGo('profile')}>👤 My Profile</button>
            </div>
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
                        {!passActive && <div>✓ Mock Test 1 — Free</div>}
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
              <p>No exams found. Please refresh and try again.</p>
            </div>
          )}

          <div className="card">
            <div className="row space-between">
              <div>
                <h3 style={{ margin: 0 }}>📝 Today's Daily Quiz</h3>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  10 questions • {targetExam?.name || 'Target exam'} • a new quiz every day
                </p>
              </div>
              <div className="center">
                <div className="streak"><span className="flame">🔥</span> {streak}</div>
                <div className="small muted">day streak</div>
              </div>
            </div>
            <div className="row mt">
              {daily?.attempted ? (
                <span className="badge badge-pyq">✓ Today's quiz is done — come back tomorrow!</span>
              ) : (
                <button className="btn btn-gold" onClick={startDaily}>
                  {passActive ? 'Start Daily Quiz' : '🔒 Unlock Daily Quiz'}
                </button>
              )}
              <button className="btn btn-outline btn-sm" onClick={() => onGo('topic')}>Topic Practice</button>
              <button className="btn btn-outline btn-sm" onClick={() => onGo('progress')}>My Progress</button>
              <button className="btn btn-outline btn-sm" onClick={() => onGo('bookmarks')}>Bookmarks</button>
            </div>
          </div>

          {passActive && (
            <div className="card">
              <h3 style={{ margin: 0 }}>🎯 My Weak Topics Practice</h3>
              {adaptiveLoading ? (
                <div className="mt"><div className="skeleton" style={{ height: 20 }} /><div className="skeleton" style={{ height: 20, marginTop: 8 }} /></div>
              ) : adaptiveError ? (
                <p className="muted mt">{adaptiveError}</p>
              ) : adaptive ? (
                <>
                  <p className="muted" style={{ margin: '4px 0 0' }}>
                    15 questions on your weakest topics — updated after every attempt.
                  </p>
                  <div className="row mt" style={{ gap: 6 }}>
                    {(adaptive.topics || []).map((t) => (
                      <span key={t} className="badge badge-gold">{t}</span>
                    ))}
                  </div>
                  <div className="row mt">
                    <button className="btn btn-gold" onClick={startAdaptive}>Start Weak Topics Practice</button>
                  </div>
                </>
              ) : null}
            </div>
          )}

          <div className="card">
            <h3 style={{ margin: 0 }}>📅 Your Weekly Plan{plan?.weekStart ? ` (${new Date(plan.weekStart).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${new Date(plan.weekEnd).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})` : ''}</h3>
            {planLoading ? (
              <div className="mt">
                <div className="skeleton" style={{ height: 56 }} />
                <div className="skeleton" style={{ height: 56, marginTop: 8 }} />
                <div className="skeleton" style={{ height: 56, marginTop: 8 }} />
              </div>
            ) : plan && plan.days && plan.days.length > 0 ? (
              <>
                <p className="muted" style={{ margin: '4px 0 10px' }}>
                  {plan.personalized
                    ? 'Built from your own results — your weakest topics get the most practice this week. It changes every week as your performance changes.'
                    : 'A starter plan that rotates every week. Take a few tests and it will focus on your weakest topics automatically.'}
                </p>
                {plan.focusAreas && plan.focusAreas.length > 0 && (
                  <div className="mb">
                    <b>🎯 Focus areas (your weakest topics)</b>
                    <div className="row mt" style={{ gap: 6 }}>
                      {plan.focusAreas.map((f) => (
                        <span key={`${f.subject}-${f.topic}`} className="badge badge-gold">
                          {f.topic} • {f.accuracy}% accuracy ({f.wrong}/{f.attempted} wrong)
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {plan.days.map((d) => (
                  <div key={d.day} className="plan-day">
                    <div className="plan-day-num">Day {d.day}</div>
                    <div className="plan-day-body">
                      <div className="plan-day-date">
                        {d.date ? new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : ''}{d.isToday ? ' • Today' : ''}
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
              <p className="muted mt">Your plan is not ready yet — take your first test and your 7-day plan will appear here.</p>
            )}
          </div>

          <div className="series-head">
            <h2>Why MockMantra?</h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              Not just tests — a system that understands your preparation.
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
