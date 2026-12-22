import React, { useEffect, useState } from 'react';
import { getAdaptiveQuiz, getCatalog, getDailyQuiz, getExams, getPlan } from '../api.js';
import { getExamLogo } from '../logos.js';
import { CATEGORY_ORDER, groupExams } from './Profile.jsx';
import { t } from '../i18n.js';

const JOURNEY = [
  { step: 'journeyLearn', text: 'journeyLearnText' },
  { step: 'journeyPractice', text: 'journeyPracticeText' },
  { step: 'journeyImprove', text: 'journeyImproveText' },
  { step: 'journeySucceed', text: 'journeySucceedText' },
];

const WHY = [
  { icon: '🎯', title: 'why1Title', text: 'why1Text' },
  { icon: '🔍', title: 'why2Title', text: 'why2Text' },
  { icon: '🗺️', title: 'why3Title', text: 'why3Text' },
  { icon: '📶', title: 'why4Title', text: 'why4Text' },
];

export default function Dashboard({ lang = 'en', user, passActive, passExpiresAt, onOpenExam, onStartDaily, onStartAdaptive, cachedTest, onResumeTest, onGo, onNeedPass }) {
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
    ? (passExpiresAt
        ? t(lang, 'passActiveTill', { date: new Date(passExpiresAt).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })
        : t(lang, 'passActiveShort'))
    : t(lang, 'freePlanText');

  const stats = [
    { value: String(allExams.length || 22), label: t(lang, 'statSubExams') },
    { value: String((allExams.length || 22) * 40), label: t(lang, 'statTotalTests') },
    { value: '137', label: t(lang, 'statPyqs') },
    { value: '₹9', label: t(lang, 'statPassStarts') },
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
        <h2>{t(lang, 'hello', { name: user?.name || t(lang, 'student') })}</h2>
        <div className="hero-headline">{t(lang, 'heroHeadline')}</div>
        <p>
          {t(lang, 'targetExam')} <span className="gold-text">{targetExam?.name || user?.targetExam || '—'}</span>
        </p>
        <p>{passText}</p>
        {!passActive && (
          <button className="btn btn-gold btn-sm mt" onClick={onNeedPass}>{t(lang, 'viewPlansFrom')}</button>
        )}
        <div className="journey">
          {JOURNEY.map((j, i) => (
            <div key={j.step} className="journey-step">
              <div className="journey-num">{i + 1}</div>
              <b>{t(lang, j.step)}</b>
              <span>{t(lang, j.text)}</span>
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
              <h3 style={{ margin: 0 }}>{t(lang, 'unfinishedTest')}</h3>
              <p className="muted" style={{ margin: '4px 0 10px' }}>
                {cachedTest.title} • {t(lang, 'answeredOf', { done: Object.keys(cachedTest.answers || {}).length, total: cachedTest.questions.length })}
              </p>
              <button className="btn btn-gold btn-sm" onClick={onResumeTest}>{t(lang, 'resumeTest')}</button>
            </div>
          )}

          <div className="series-head">
            <h2>{showAll ? t(lang, 'allTestSeries') : t(lang, 'examTestSeries', { cat: activeCategory || t(lang, 'yourExam') })}</h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {showAll
                ? t(lang, 'allSeriesSub')
                : t(lang, 'targetSeriesSub', { cat: targetCategory })}
            </p>
          </div>

          {/* Exam dropdown: category first, then its sub-exams below */}
          <div className="card cat-picker">
            <div className="field">
              <label htmlFor="dash-category">{t(lang, 'selectExam')}</label>
              <select
                id="dash-category"
                value={showAll ? '' : activeCategory}
                onChange={(e) => {
                  if (!e.target.value) { setShowAll(true); setCategory(''); }
                  else { setShowAll(false); setCategory(e.target.value); }
                }}
              >
                <option value="">{t(lang, 'viewAllExams')}</option>
                {CATEGORY_ORDER.filter((cat) => allExams.some((e) => e.category === cat)).map((cat) => (
                  <option key={cat} value={cat}>{cat}{cat === targetCategory ? ' ' + t(lang, 'yourTarget') : ''}</option>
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
                  {t(lang, 'showTargetOnly')}
                </button>
              ) : (
                <button className="btn btn-outline btn-sm" onClick={() => setShowAll(true)}>
                  {t(lang, 'viewAllExams')}
                </button>
              )}
              <button className="btn btn-outline btn-sm" onClick={() => onGo('current-affairs')}>{t(lang, 'currentAffairsNotes')}</button>
              <button className="btn btn-outline btn-sm" onClick={() => onGo('profile')}>{t(lang, 'myProfile')}</button>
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
                        {t(lang, 'testsHindiEnglish', { n: counts.total })}
                      </div>
                      <div className="tile-breakdown">
                        <div>{t(lang, 'pyqPapers', { n: counts.pyq })}</div>
                        <div>{t(lang, 'fullMocks', { n: counts.mock })}</div>
                        {!passActive && <div>{t(lang, 'mock1Free')}</div>}
                      </div>
                      <div className="meta">
                        {t(lang, 'questionsPerTest', { q: ex.totalQ, min: ex.durationMin })}
                        <br />
                        {ex.subjects ? ex.subjects.map((s) => s.name).join(' • ') : ''}
                      </div>
                      <div className="tile-cta">{t(lang, 'startPractice')}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {grouped.length === 0 && (
            <div className="empty">
              <img className="owl" src="/owl.svg" alt="owl" />
              <p>{t(lang, 'noExams')}</p>
            </div>
          )}

          <div className="card">
            <div className="row space-between">
              <div>
                <h3 style={{ margin: 0 }}>{t(lang, 'dailyQuiz')}</h3>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  {t(lang, 'dailyQuizSub', { exam: targetExam?.name || t(lang, 'targetExam').replace(':', '') })}
                </p>
              </div>
              <div className="center">
                <div className="streak"><span className="flame">🔥</span> {streak}</div>
                <div className="small muted">{t(lang, 'dayStreak')}</div>
              </div>
            </div>
            <div className="row mt">
              {daily?.attempted ? (
                <span className="badge badge-pyq">{t(lang, 'dailyDone')}</span>
              ) : (
                <button className="btn btn-gold" onClick={startDaily}>
                  {passActive ? t(lang, 'startDailyQuiz') : t(lang, 'unlockDailyQuiz')}
                </button>
              )}
              <button className="btn btn-outline btn-sm" onClick={() => onGo('topic')}>{t(lang, 'topicPractice')}</button>
              <button className="btn btn-outline btn-sm" onClick={() => onGo('progress')}>{t(lang, 'myProgress')}</button>
              <button className="btn btn-outline btn-sm" onClick={() => onGo('bookmarks')}>{t(lang, 'bookmarks')}</button>
            </div>
          </div>

          {passActive && (
            <div className="card">
              <h3 style={{ margin: 0 }}>{t(lang, 'weakPractice')}</h3>
              {adaptiveLoading ? (
                <div className="mt"><div className="skeleton" style={{ height: 20 }} /><div className="skeleton" style={{ height: 20, marginTop: 8 }} /></div>
              ) : adaptiveError ? (
                <p className="muted mt">{adaptiveError}</p>
              ) : adaptive ? (
                <>
                  <p className="muted" style={{ margin: '4px 0 0' }}>
                    {t(lang, 'weakPracticeSub')}
                  </p>
                  <div className="row mt" style={{ gap: 6 }}>
                    {(adaptive.topics || []).map((t) => (
                      <span key={t} className="badge badge-gold">{t}</span>
                    ))}
                  </div>
                  <div className="row mt">
                    <button className="btn btn-gold" onClick={startAdaptive}>{t(lang, 'startWeakPractice')}</button>
                  </div>
                </>
              ) : null}
            </div>
          )}

          <div className="card">
            <h3 style={{ margin: 0 }}>{t(lang, 'weeklyPlan')}{plan?.weekStart ? ` (${new Date(plan.weekStart).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' })} – ${new Date(plan.weekEnd).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' })})` : ''}</h3>
            {planLoading ? (
              <div className="mt">
                <div className="skeleton" style={{ height: 56 }} />
                <div className="skeleton" style={{ height: 56, marginTop: 8 }} />
                <div className="skeleton" style={{ height: 56, marginTop: 8 }} />
              </div>
            ) : plan && plan.days && plan.days.length > 0 ? (
              <>
                <p className="muted" style={{ margin: '4px 0 10px' }}>
                  {plan.personalized ? t(lang, 'planPersonalized') : t(lang, 'planStarter')}
                </p>
                {plan.focusAreas && plan.focusAreas.length > 0 && (
                  <div className="mb">
                    <b>{t(lang, 'focusAreas')}</b>
                    <div className="row mt" style={{ gap: 6 }}>
                      {plan.focusAreas.map((f) => (
                        <span key={`${f.subject}-${f.topic}`} className="badge badge-gold">
                          {f.topic} • {t(lang, 'accuracyWrong', { acc: f.accuracy, wrong: f.wrong, attempted: f.attempted })}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {plan.days.map((d) => (
                  <div key={d.day} className="plan-day">
                    <div className="plan-day-num">{t(lang, 'day', { n: d.day })}</div>
                    <div className="plan-day-body">
                      <div className="plan-day-date">
                        {d.date ? new Date(d.date).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : ''}{d.isToday ? ' • ' + t(lang, 'today') : ''}
                        {(d.focus || []).length > 0 && (
                          <span> • {t(lang, 'focus')}: <b>{(d.focus || []).join(', ')}</b></span>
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
              <p className="muted mt">{t(lang, 'planNotReady')}</p>
            )}
          </div>

          <div className="series-head">
            <h2>{t(lang, 'whyTitle')}</h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {t(lang, 'whySub')}
            </p>
          </div>
          <div className="why-grid">
            {WHY.map((w) => (
              <div key={w.title} className="why-item">
                <div className="why-icon">{w.icon}</div>
                <h4>{t(lang, w.title)}</h4>
                <p>{t(lang, w.text)}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
