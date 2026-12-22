import React, { useEffect, useState } from 'react';
import { downloadNotesPdf, getCurrentAffairs, getCurrentAffairsQuiz, getNotesList } from '../api.js';
import { CATEGORY_ORDER } from './Profile.jsx';

export default function CurrentAffairs({ user, passActive, onStartQuiz, onBack, onNeedPass }) {
  const [items, setItems] = useState([]);
  const [notes, setNotes] = useState([]);
  const [tag, setTag] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.all([getCurrentAffairs(tag || undefined), getNotesList().catch(() => ({ notes: [] }))])
      .then(([ca, n]) => {
        if (!alive) return;
        setItems(ca.items || []);
        setNotes(n.notes || []);
      })
      .catch((err) => alive && setError(err.message || 'Could not load current affairs.'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [tag]);

  const startQuiz = async () => {
    if (!passActive) return onNeedPass();
    setBusy(true);
    setError('');
    try {
      const quiz = await getCurrentAffairsQuiz();
      onStartQuiz(quiz);
    } catch (err) {
      if (err.status === 403) onNeedPass();
      else setError(err.message || 'Could not load the current affairs quiz.');
    } finally {
      setBusy(false);
    }
  };

  const download = async (category) => {
    setDownloading(category);
    setError('');
    try {
      await downloadNotesPdf(category);
    } catch (err) {
      setError(err.message || 'Could not download the notes PDF.');
    } finally {
      setDownloading('');
    }
  };

  return (
    <div className="container">
      <div className="row space-between mb">
        <h2 style={{ margin: 0, color: 'var(--navy-dark)' }}>📰 Current Affairs</h2>
        <button className="btn btn-outline btn-sm" onClick={onBack}>← Dashboard</button>
      </div>

      {error && <div className="error-box">{error}</div>}

      <div className="card">
        <div className="row space-between">
          <div>
            <h3 style={{ margin: 0 }}>Daily Current Affairs Quiz</h3>
            <p className="muted" style={{ margin: '4px 0 0' }}>10 questions on recent events, awards, sports and government schemes.</p>
          </div>
          <button className="btn btn-gold btn-sm" onClick={startQuiz} disabled={busy}>
            {passActive ? (busy ? 'Loading…' : 'Start Quiz') : '🔒 Unlock with Pass'}
          </button>
        </div>
        <div className="subexam-row mt">
          <button className={`subexam-chip ${tag === '' ? 'active' : ''}`} onClick={() => setTag('')}>All Exams</button>
          {CATEGORY_ORDER.map((cat) => (
            <button key={cat} className={`subexam-chip ${tag === cat ? 'active' : ''}`} onClick={() => setTag(cat)}>
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>Latest Updates</h3>
        <p className="muted small" style={{ margin: '0 0 6px' }}>
          Updated automatically • only the last 3 months are shown, older items are removed.
        </p>
        {loading ? (
          <p className="muted">Loading current affairs…</p>
        ) : items.length === 0 ? (
          <p className="muted">Fresh updates are being fetched — please check again in a few minutes.</p>
        ) : (
          items.map((item, i) => (
            <div className="ca-item" key={`${item.date}-${i}`}>
              <div className="ca-date">
                {new Date(item.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                {(item.tags || []).length > 0 && <span> • {item.tags.join(', ')}</span>}
                {item.source && <span> • Source: {item.source}</span>}
              </div>
              <div className="ca-title">{item.title}</div>
              <p className="muted" style={{ margin: 0 }}>{item.summary}</p>
              {item.sourceUrl && (
                <a className="small" href={item.sourceUrl} target="_blank" rel="noreferrer">Read full report →</a>
              )}
            </div>
          ))
        )}
      </div>

      <div className="card">
        <h3>📄 Exam Notes (PDF)</h3>
        <p className="muted" style={{ margin: '0 0 10px' }}>
          Download key revision notes and formulas for your exam as a PDF.
        </p>
        {notes.map((n) => (
          <div className="kv-row" key={n.category}>
            <span className="k">
              <b style={{ color: 'var(--heading)' }}>{n.category}</b>
              <span className="small"> — {(n.sections || []).join(' • ')}</span>
            </span>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => download(n.category)}
              disabled={downloading === n.category}
            >
              {downloading === n.category ? 'Downloading…' : 'Download PDF'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
