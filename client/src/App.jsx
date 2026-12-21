import React, { useCallback, useEffect, useState } from 'react';
import { ApiError, getSession, getToken, logout, setToken, getTest, getAttempt, getAttempts, TEST_CACHE_KEY } from './api.js';
import Login from './views/Login.jsx';
import Profile from './views/Profile.jsx';
import Payment from './views/Payment.jsx';
import Dashboard from './views/Dashboard.jsx';
import ExamTests from './views/ExamTests.jsx';
import TestScreen from './views/TestScreen.jsx';
import Analysis from './views/Analysis.jsx';
import Bookmarks from './views/Bookmarks.jsx';
import TopicPractice from './views/TopicPractice.jsx';
import Progress from './views/Progress.jsx';
import CurrentAffairs from './views/CurrentAffairs.jsx';

const LANG_KEY = 'mm_lang';
const THEME_KEY = 'mm_theme';
const LOWDATA_KEY = 'mm_lowdata';

function readCachedTest() {
  try {
    return JSON.parse(localStorage.getItem(TEST_CACHE_KEY) || 'null');
  } catch {
    return null;
  }
}

// view: { name, ...params }
// names: loading | login | profile | payment | dashboard | exam | test | analysis | bookmarks | topic | progress
export default function App() {
  const [view, setView] = useState({ name: 'loading' });
  const [user, setUser] = useState(null);
  const [passActive, setPassActive] = useState(false);
  const [passExpiresAt, setPassExpiresAt] = useState(null);
  const [lang, setLang] = useState(() => localStorage.getItem(LANG_KEY) || 'en');
  const [bootError, setBootError] = useState('');
  const [testCtx, setTestCtx] = useState(null); // { title, questions, durationMin, kind, testId, parentAttemptId }
  const [analysis, setAnalysis] = useState(null);
  const [cachedTest, setCachedTest] = useState(() => readCachedTest());

  // Theme: saved preference wins, else follow the system setting.
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  // Low-data mode: hides mascot illustrations / non-essential images.
  const [lowData, setLowData] = useState(() => localStorage.getItem(LOWDATA_KEY) === '1');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(LOWDATA_KEY, lowData ? '1' : '0');
  }, [lowData]);

  const refreshCachedTest = useCallback(() => setCachedTest(readCachedTest()), []);

  const changeLang = (l) => {
    setLang(l);
    localStorage.setItem(LANG_KEY, l);
  };

  // Freemium routing: logged-out -> login; no profile -> profile setup;
  // otherwise straight to the dashboard. Payment is never asked after
  // login — only when a locked test/quiz is opened.
  const routeFromSession = useCallback((session) => {
    if (!session || !session.loggedIn || !session.user) {
      setUser(null);
      setPassActive(false);
      setPassExpiresAt(null);
      setView({ name: 'login' });
      return;
    }
    setUser(session.user);
    setPassActive(!!session.passActive);
    setPassExpiresAt(session.passExpiresAt || null);
    if (!session.user.profileComplete) setView({ name: 'profile-setup' });
    else setView({ name: 'dashboard' });
  }, []);

  const bootstrap = useCallback(async () => {
    if (!getToken()) {
      setView({ name: 'login' });
      return;
    }
    try {
      const session = await getSession();
      routeFromSession(session);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setView({ name: 'login' });
      } else {
        setBootError(err.message || 'Could not verify your session.');
        setView({ name: 'login' });
      }
    }
  }, [routeFromSession]);

  useEffect(() => {
    bootstrap();
    const onUnauthorized = () => {
      setToken(null);
      setUser(null);
      setPassActive(false);
      setView({ name: 'login' });
    };
    window.addEventListener('mm:unauthorized', onUnauthorized);
    return () => window.removeEventListener('mm:unauthorized', onUnauthorized);
  }, [bootstrap]);

  const goDashboard = () => { refreshCachedTest(); setView({ name: 'dashboard' }); };
  const goPayment = () => setView({ name: 'payment' });

  const handleLogout = async () => {
    try { await logout(); } catch { /* token cleared anyway */ }
    setToken(null);
    setUser(null);
    setPassActive(false);
    setPassExpiresAt(null);
    setView({ name: 'login' });
  };

  const refreshSession = async () => {
    try {
      const session = await getSession();
      setUser(session.user);
      setPassActive(!!session.passActive);
      setPassExpiresAt(session.passExpiresAt || null);
    } catch { /* keep current state */ }
  };

  // ---- Test launching ----
  const startExamTest = async (exam, test) => {
    setView({ name: 'loading' });
    try {
      const res = await getTest(exam.id, test.type, test.num);
      setTestCtx({
        title: `${exam.name} — ${test.title}`,
        questions: res.questions || [],
        durationMin: res.test?.durationMin || test.durationMin,
        kind: 'test',
        testId: res.test?.id || test.id,
        parentAttemptId: null,
      });
      setView({ name: 'test' });
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setPassActive(false);
        setView({ name: 'payment' });
      } else {
        alert(err.message || 'Could not load the test.');
        setView({ name: 'exam', exam });
      }
    }
  };

  const startDaily = (quiz) => {
    setTestCtx({
      title: `Daily Quiz — ${quiz.exam || ''} (${quiz.date || 'today'})`,
      questions: quiz.questions || [],
      durationMin: 15,
      kind: 'daily',
      testId: quiz.quizId,
      parentAttemptId: null,
    });
    setView({ name: 'test' });
  };

  const startTopicQuiz = (quiz, exam) => {
    setTestCtx({
      title: `Topic Practice — ${quiz.subject} (${exam?.name || quiz.exam})`,
      questions: quiz.questions || [],
      durationMin: 20,
      kind: 'topic',
      testId: quiz.quizId,
      parentAttemptId: null,
    });
    setView({ name: 'test' });
  };

  const startRevision = (rev, parentAnalysis) => {
    setTestCtx({
      title: `Revision — Wrong Questions (${(rev.questions || []).length})`,
      questions: rev.questions || [],
      durationMin: Math.max(10, (rev.questions || []).length),
      kind: 'revision',
      testId: parentAnalysis._testId || parentAnalysis.testId || parentAnalysis.attemptId,
      parentAttemptId: parentAnalysis.attemptId,
    });
    setView({ name: 'test' });
  };

  const startCurrentAffairs = (quiz) => {
    setTestCtx({
      title: `Current Affairs Quiz (${quiz.date || 'today'})`,
      questions: quiz.questions || [],
      durationMin: 15,
      kind: 'current-affairs',
      testId: quiz.quizId,
      parentAttemptId: null,
    });
    setView({ name: 'test' });
  };

  const startAdaptive = (quiz) => {
    setTestCtx({
      title: `Weak Topics Practice — ${(quiz.topics || []).join(', ') || 'your weak topics'}`,
      questions: quiz.questions || [],
      durationMin: 15,
      kind: 'adaptive',
      testId: quiz.quizId,
      parentAttemptId: null,
    });
    setView({ name: 'test' });
  };

  const resumeCachedTest = () => {
    const c = readCachedTest();
    if (!c || !c.questions || c.questions.length === 0) return;
    setTestCtx({
      title: c.title,
      questions: c.questions,
      durationMin: c.durationMin,
      kind: c.kind,
      testId: c.testId,
      parentAttemptId: c.parentAttemptId || null,
      initialAnswers: c.answers || {},
      initialIdx: c.idx || 0,
      initialRemaining: c.remaining || null,
    });
    setView({ name: 'test' });
  };

  const onTestSubmit = (result) => {
    // Keep the original testId on the analysis: revision submit needs it
    // (the analysis object itself carries no testId).
    setAnalysis({ ...result, _testId: testCtx ? testCtx.testId : undefined });
    setTestCtx(null);
    refreshCachedTest();
    refreshSession();
    setView({ name: 'analysis' });
  };

  const openAttempt = async (attemptId) => {
    try {
      const [result, list] = await Promise.all([getAttempt(attemptId), getAttempts()]);
      const row = (list.attempts || []).find((a) => a.id === attemptId);
      setAnalysis({ ...result, _testId: row ? row.testId : undefined });
      setView({ name: 'analysis' });
    } catch (err) {
      alert(err.message || 'Could not load the attempt.');
    }
  };

  // ---- Render ----
  if (view.name === 'loading') {
    return (
      <div className={`app ${lowData ? 'lowdata' : ''}`}>
        <div className="loading">
          <img className="owl" src="/owl.svg" alt="MockMantra" />
          <p>Loading MockMantra…</p>
          {bootError && <div className="error-box" style={{ maxWidth: 420, margin: '12px auto' }}>{bootError}</div>}
        </div>
      </div>
    );
  }

  if (view.name === 'login') {
    return (
      <div className={`app ${lowData ? 'lowdata' : ''}`}>
        <Login
          onLoggedIn={(u) => {
            setUser(u);
            // Session decides next step (profile vs payment vs dashboard).
            bootstrap();
          }}
        />
      </div>
    );
  }

  const topbar = (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand" onClick={goDashboard} style={{ cursor: 'pointer' }}>
          <img src="/owl.svg" alt="MockMantra owl" />
          <span>MockMantra<small>Free test in every exam • Plans from ₹9</small></span>
        </div>
        <div className="topbar-spacer" />
        <button
          className="btn-ghost-light icon-btn"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
        </button>
        <button
          className={`btn-ghost-light icon-btn ${lowData ? 'active-toggle' : ''}`}
          onClick={() => setLowData(!lowData)}
          title={lowData ? 'Turn off low-data mode' : 'Low-data mode: hide images and use less data'}
          aria-label="Low-data mode toggle"
          aria-pressed={lowData}
        >
          {lowData ? '📶 Low-data: ON' : '📶 Low-data'}
        </button>
        <span className={`pass-chip ${passActive ? '' : 'expired'}`}>
          {passActive ? '✓ Pass Active' : 'Free Plan'}
        </span>
        <div className="lang-toggle">
          <button className={lang === 'en' ? 'active' : ''} onClick={() => changeLang('en')}>EN</button>
          <button className={lang === 'hi' ? 'active' : ''} onClick={() => changeLang('hi')}>हिंदी</button>
        </div>
        {user && (
          <button className="btn-ghost-light" onClick={() => setView({ name: 'profile' })}>Profile</button>
        )}
        {user && (
          <button className="btn-ghost-light" onClick={handleLogout}>Logout</button>
        )}
      </div>
    </header>
  );

  const footer = (
    <footer className="footer">
      MockMantra — Previous Year Papers &amp; Mock Tests • JEE • NEET • UPSC • State PCS • BPSC • SSC • Railways • Banking
      <br />
      <span className="small">
        MockMantra is an independent practice app and is not affiliated with, endorsed by, or connected to NTA, UPSC, State PSCs, BPSC, RRB, SSC, IBPS, SBI or RBI. Logos are shown only to identify the exam.
      </span>
    </footer>
  );

  let body = null;
  switch (view.name) {
    case 'profile-setup':
      body = <Profile user={user} mode="onboarding" onSaved={(u) => { setUser(u); setView({ name: 'dashboard' }); }} />;
      break;
    case 'profile':
      body = (
        <Profile
          user={user}
          mode="view"
          onSaved={(u) => setUser(u)}
          onBack={goDashboard}
          onNeedPass={goPayment}
        />
      );
      break;
    case 'current-affairs':
      body = (
        <CurrentAffairs
          user={user}
          passActive={passActive}
          onStartQuiz={startCurrentAffairs}
          onBack={goDashboard}
          onNeedPass={goPayment}
        />
      );
      break;
    case 'payment':
      body = (
        <Payment
          user={user}
          onActivated={(expiresAt) => {
            setPassActive(true);
            setPassExpiresAt(expiresAt);
            setView({ name: 'dashboard' });
          }}
          onBackToDashboard={goDashboard}
        />
      );
      break;
    case 'dashboard':
      body = (
        <Dashboard
          user={user}
          passActive={passActive}
          passExpiresAt={passExpiresAt}
          onLogout={handleLogout}
          onOpenExam={(exam) => setView({ name: 'exam', exam })}
          onStartDaily={startDaily}
          onStartAdaptive={startAdaptive}
          cachedTest={cachedTest}
          onResumeTest={resumeCachedTest}
          onGo={(name) => setView({ name })}
          onNeedPass={goPayment}
        />
      );
      break;
    case 'exam':
      body = (
        <ExamTests
          exam={view.exam}
          passActive={passActive}
          onStartTest={startExamTest}
          onBack={goDashboard}
          onNeedPass={goPayment}
        />
      );
      break;
    case 'test':
      body = testCtx ? (
        <TestScreen
          {...testCtx}
          lang={lang}
          onLangChange={changeLang}
          onSubmit={onTestSubmit}
          onExit={() => { setTestCtx(null); refreshCachedTest(); goDashboard(); }}
        />
      ) : null;
      break;
    case 'analysis':
      body = (
        <Analysis
          analysis={analysis}
          lang={lang}
          onLangChange={changeLang}
          onRevise={startRevision}
          onBack={goDashboard}
        />
      );
      break;
    case 'bookmarks':
      body = <Bookmarks lang={lang} onLangChange={changeLang} onBack={goDashboard} />;
      break;
    case 'topic':
      body = <TopicPractice user={user} onStart={startTopicQuiz} onBack={goDashboard} />;
      break;
    case 'progress':
      body = <Progress onBack={goDashboard} onOpenAttempt={openAttempt} />;
      break;
    default:
      body = <div className="container"><div className="error-box">Something went wrong — please go back.</div></div>;
  }

  return (
    <div className={`app ${lowData ? 'lowdata' : ''}`}>
      {topbar}
      <div key={view.name} className="view-enter">
        {body}
      </div>
      {footer}
    </div>
  );
}
