import React, { useEffect, useState } from 'react';
import { getWeightage } from '../api.js';
import { getExamLogo } from '../logos.js';

// Test list for one exam, from GET /api/catalog data.
// Props: exam (catalog entry with tests[]), passActive, onStartTest(exam, test), onBack, onNeedPass
export default function ExamTests({ exam, passActive, onStartTest, onBack, onNeedPass }) {
  const [tab, setTab] = useState('pyq');
  const [weightage, setWeightage] = useState(null);
  const [weightageLoading, setWeightageLoading] = useState(true);
  const tests = (exam?.tests || []).filter((t) => t.type === tab);

  useEffect(() => {
    let alive = true;
    if (!exam?.id) return;
    setWeightageLoading(true);
    getWeightage(exam.id)
      .then((w) => alive && setWeightage(w))
      .catch(() => alive && setWeightage(null))
      .finally(() => alive && setWeightageLoading(false));
    return () => { alive = false; };
  }, [exam?.id]);

  const openTest = (t) => {
    if (t.locked || !passActive) return onNeedPass();
    onStartTest(exam, t);
  };

  const logo = getExamLogo(exam?.id);

  return (
    <div className="container" data-cat={exam?.category}>
      <div className="row space-between mb">
        <div className="row" style={{ gap: 12 }}>
          {logo && (
            <span className="exam-logo exam-logo-sm">
              <img src={logo.src} alt={logo.alt} loading="lazy" />
            </span>
          )}
          <div>
            <h2 style={{ margin: 0, color: 'var(--navy-dark)' }}>{exam?.name}</h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {exam?.category} • {exam?.totalQ} questions • {exam?.durationMin} min per test
            </p>
          </div>
        </div>
        <button className="btn btn-outline btn-sm" onClick={onBack}>← Saare Exams</button>
      </div>

      {!passActive && (
        <div className="info-box">
          🔒 Tests locked hain — pehle <b>₹10 Day Pass</b> lo, phir saare 40 tests (20 PYQ + 20 Mock) unlimited milega.
          <div className="mt"><button className="btn btn-gold btn-sm" onClick={onNeedPass}>₹10 Day Pass Lo</button></div>
        </div>
      )}

      <div className="row mb">
        <button className={`btn btn-sm ${tab === 'pyq' ? 'btn-gold' : 'btn-outline'}`} onClick={() => setTab('pyq')}>
          Previous Year Papers (20)
        </button>
        <button className={`btn btn-sm ${tab === 'mock' ? 'btn-gold' : 'btn-outline'}`} onClick={() => setTab('mock')}>
          New Mock Tests (20)
        </button>
      </div>

      {/* PYQ topic-weightage map — ranked by real-PYQ frequency */}
      <div className="card">
        <h3 style={{ margin: 0 }}>📊 Topic Weightage — Real PYQ mein kya aata hai</h3>
        {weightageLoading ? (
          <div className="mt"><div className="skeleton" style={{ height: 20 }} /><div className="skeleton" style={{ height: 20, marginTop: 8 }} /></div>
        ) : weightage && weightage.topics && weightage.topics.length > 0 ? (
          <>
            <p className="muted" style={{ margin: '4px 0 10px' }}>
              {weightage.totalRealPyqs} verified real PYQs ke basis par — topics ranked by frequency.
            </p>
            {weightage.topics.map((t) => (
              <div className="bar-row" key={`${t.subject}-${t.topic}`}>
                <div className="bar-label">
                  <span>{t.topic} <span className="muted small">• {t.subject}</span></span>
                  <span>{t.count} PYQ • {t.weightPct}%</span>
                </div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${t.weightPct}%` }} /></div>
              </div>
            ))}
            {weightage.note && (
              <p className="small muted" style={{ margin: '10px 0 0' }}>ℹ️ {weightage.note}</p>
            )}
          </>
        ) : (
          <p className="muted mt">Is exam ke liye weightage data abhi available nahi hai.</p>
        )}
      </div>

      {tests.length === 0 ? (
        <div className="card empty">
          <img className="owl" src="/owl.svg" alt="owl" />
          <p>Is section mein abhi koi test nahi mila.</p>
        </div>
      ) : (
        tests.map((t) => (
          <div key={t.id} className={`test-row ${t.locked || !passActive ? 'locked' : ''}`}>
            <div className="info">
              <div className="title">{t.title}</div>
              <div className="meta">
                {t.totalQ} questions • {t.durationMin} min
              </div>
              <div className="mt" style={{ marginTop: 6 }}>
                {t.type === 'pyq' && t.pyqCount > 0 && (
                  <span className="badge badge-pyq">{t.pyqCount} Real PYQ</span>
                )}
                {t.type === 'pyq' && t.pyqCount === 0 && (
                  <span className="badge badge-practice">PYQ pattern</span>
                )}
                {t.type === 'mock' && <span className="badge badge-practice">New Mock</span>}
                {(t.locked || !passActive) && <span className="badge badge-lock">🔒 Locked</span>}
              </div>
            </div>
            <button className="btn btn-sm" onClick={() => openTest(t)} disabled={t.locked || !passActive}>
              {t.locked || !passActive ? 'Locked' : 'Start'}
            </button>
          </div>
        ))
      )}
    </div>
  );
}
