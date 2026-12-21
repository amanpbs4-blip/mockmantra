import React, { useEffect, useState } from 'react';
import { deleteBookmark, getBookmarks, qOptions, qSolution, qText } from '../api.js';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function Bookmarks({ lang, onLangChange, onBack }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getBookmarks()
      .then((res) => setItems(res.bookmarks || []))
      .catch((err) => setError(err.message || 'Could not load bookmarks.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const remove = async (id) => {
    try {
      await deleteBookmark(id);
      setItems((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      setError(err.message || 'Could not delete the bookmark.');
    }
  };

  return (
    <div className="container">
      <div className="row space-between mb">
        <h2 style={{ margin: 0, color: 'var(--navy-dark)' }}>🔖 My Bookmarks</h2>
        <div className="row">
          <div className="lang-toggle" style={{ borderColor: 'var(--navy)' }}>
            <button className={lang === 'en' ? 'active' : ''} onClick={() => onLangChange('en')} style={{ color: lang === 'en' ? 'var(--navy-dark)' : 'var(--navy)' }}>EN</button>
            <button className={lang === 'hi' ? 'active' : ''} onClick={() => onLangChange('hi')} style={{ color: lang === 'hi' ? 'var(--navy-dark)' : 'var(--navy)' }}>हिंदी</button>
          </div>
          <button className="btn btn-outline btn-sm" onClick={onBack}>← Dashboard</button>
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}

      {loading ? (
        <div className="loading"><img className="owl" src="/owl.svg" alt="loading" /><p>Loading…</p></div>
      ) : items.length === 0 ? (
        <div className="card empty">
          <img className="owl" src="/owl.svg" alt="owl" />
          <p><b>No bookmarks yet.</b></p>
          <p className="small">Tap "Bookmark" below any question on the analysis screen — it will be saved here for revision.</p>
        </div>
      ) : (
        items.map((b) => {
          const q = b.question || {};
          const sol = qSolution(q, lang);
          return (
            <div className="card" key={b.id}>
              <div>
                <span className="badge badge-practice">{q.subject || ''}</span>
                {q.topic && <span className="badge badge-gold">{q.topic}</span>}
                <span className={q.kind === 'pyq' ? 'badge badge-pyq' : 'badge badge-practice'}>
                  {q.kind === 'pyq' ? `Real PYQ${q.year ? ' • ' + q.year : ''}${q.source ? ' • ' + q.source : ''}` : 'Practice'}
                </span>
              </div>
              <p className="q-text">{qText(q, lang)}</p>
              <div>
                {qOptions(q, lang).map((opt, i) => (
                  <div key={i} className={`option ${i === q.correctAnswer ? 'correct' : ''}`} style={{ cursor: 'default' }}>
                    <span className="letter">{LETTERS[i]}</span>
                    <span>{opt}{i === q.correctAnswer ? ' ✓ (Correct answer)' : ''}</span>
                  </div>
                ))}
              </div>
              {sol && <div className="solution"><b>Step-by-Step Solution:</b>{'\n'}{sol}</div>}
              <div className="row space-between mt">
                <span className="small muted">{b.createdAt ? new Date(b.createdAt).toLocaleDateString('en-IN') : ''}</span>
                <button className="btn btn-danger btn-sm" onClick={() => remove(b.id)}>Remove</button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
