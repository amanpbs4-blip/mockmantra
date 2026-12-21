import React, { useEffect, useState } from 'react';
import { downloadNotesPdf, getCatalog, getWeightage } from '../api.js';
import { getExamLogo } from '../logos.js';

// Test list for one exam. A dropdown at the top switches between the
// sub-exams of the same category (SSC: CGL/CHSL/GD/MTS, UPSC:
// Prelims/Mains, JEE: Main/Advanced, and so on).
export default function ExamTests({ exam: initialExam, passActive, onStartTest, onBack, onNeedPass }) {
  const [exam, setExam] = useState(initialExam);
  const [siblings, setSiblings] = useState([]);
  const [tab, setTab] = useState('mock');
  const [weightage, setWeightage] = useState(null);
  const [weightageLoading, setWeightageLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const tests = (exam?.tests || []).filter((t) => t.type === tab);

  useEffect(() => { setExam(initialExam); }, [initialExam]);

  useEffect(() => {
    let alive = true;
    getCatalog()
      .then((cat) => {
        if (!alive) return;
        const list = (cat.exams || []).filter((e) => e.category === initialExam?.category);
        setSiblings(list);
        const fresh = list.find((e) => e.id === initialExam?.id);
        if (fresh) setExam(fresh);
      })
      .catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const switchExam = (id) => {
    const next = siblings.find((e) => e.id === id);
    if (next) setExam(next);
  };

  const openTest = (t) => {
    if (t.locked) return onNeedPass();
    onStartTest(exam, t);
  };

  const downloadNotes = async () => {
    setDownloading(true);
    try {
      await downloadNotesPdf(exam.category);
    } catch {
      alert('Could not download the notes PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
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
        <button className="btn btn-outline btn-sm" onClick={onBack}>← All Exams</button>
      </div>

      {siblings.length > 1 && (
        <div className="card cat-picker">
          <div className="field">
            <label htmlFor="subexam">{exam?.category} — Select Paper</label>
            <select id="subexam" value={exam?.id || ''} onChange={(e) => switchExam(e.target.value)}>
              {siblings.map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.name}</option>
              ))}
            </select>
          </div>
          <div className="subexam-row">
            {siblings.map((ex) => (
              <button
                key={ex.id}
                className={`subexam-chip ${ex.id === exam?.id ? 'active' : ''}`}
                onClick={() => switchExam(ex.id)}
              >
                {ex.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {!passActive && (
        <div className="info-box">
          <b>Mock Test 1 is free</b> — start it right away, no payment needed.
          All other tests unlock with a pass starting at ₹9.
          <div className="mt"><button className="btn btn-gold btn-sm" onClick={onNeedPass}>View Plans — from ₹9</button></div>
        </div>
      )}

      <div className="row mb">
        <button className={`btn btn-sm ${tab === 'mock' ? 'btn-gold' : 'btn-outline'}`} onClick={() => setTab('mock')}>
          New Mock Tests (20)
        </button>
        <button className={`btn btn-sm ${tab === 'pyq' ? 'btn-gold' : 'btn-outline'}`} onClick={() => setTab('pyq')}>
          Previous Year Papers (20)
        </button>
        <button className="btn btn-outline btn-sm" onClick={downloadNotes} disabled={downloading}>
          {downloading ? 'Downloading…' : '📄 Notes PDF'}
        </button>
      </div>

      <div className="card">
        <h3 style={{ margin: 0 }}>📊 Topic Weightage — What Real PYQs Ask</h3>
        {weightageLoading ? (
          <div className="mt"><div className="skeleton" style={{ height: 20 }} /><div className="skeleton" style={{ height: 20, marginTop: 8 }} /></div>
        ) : weightage && weightage.topics && weightage.topics.length > 0 ? (
          <>
            <p className="muted" style={{ margin: '4px 0 10px' }}>
              Based on {weightage.totalRealPyqs} verified real PYQs — topics ranked by frequency.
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
          <p className="muted mt">Weightage data is not available for this exam yet. Practice sets follow the official paper pattern.</p>
        )}
      </div>

      {tests.length === 0 ? (
        <div className="card empty">
          <img className="owl" src="/owl.svg" alt="owl" />
          <p>No tests found in this section yet.</p>
        </div>
      ) : (
        tests.map((t) => (
          <div key={t.id} className={`test-row ${t.locked ? 'locked' : ''}`}>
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
                  <span className="badge badge-practice">PYQ Pattern</span>
                )}
                {t.type === 'mock' && <span className="badge badge-practice">New Mock</span>}
                {t.free && !passActive && <span className="badge badge-pyq">Free</span>}
                {t.locked && <span className="badge badge-lock">🔒 Locked</span>}
              </div>
            </div>
            <button className="btn btn-sm" onClick={() => openTest(t)}>
              {t.locked ? '🔒 Unlock' : 'Start'}
            </button>
          </div>
        ))
      )}
    </div>
  );
}
