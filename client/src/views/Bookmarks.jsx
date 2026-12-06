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
      .catch((err) => setError(err.message || 'Bookmarks load nahi hui.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const remove = async (id) => {
    try {
      await deleteBookmark(id);
      setItems((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      setError(err.message || 'Bookmark delete nahi hua.');
    }
  };

  return (
    <div className="container">
      <div className="row space-between mb">
        <h2 style={{ margin: 0, color: 'var(--navy-dark)' }}>🔖 Mere Bookmarks</h2>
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
        <div className="loading"><img className="owl" src="/owl.svg" alt="loading" /><p>Load ho raha hai…</p></div>
      ) : items.length === 0 ? (
        <div className="card empty">
          <img className="owl" src="/owl.svg" alt="owl" />
          <p><b>Abhi koi bookmark nahi hai.</b></p>
          <p className="small">Analysis screen par kisi bhi question ke neeche "Bookmark karo" dabao — wo yahan save ho jayega, revision ke liye.</p>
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
                    <span>{opt}{i === q.correctAnswer ? ' ✓ (Sahi jawab)' : ''}</span>
                  </div>
                ))}
              </div>
              {sol && <div className="solution"><b>Solution:</b> {sol}</div>}
              <div className="row space-between mt">
                <span className="small muted">{b.createdAt ? new Date(b.createdAt).toLocaleDateString('en-IN') : ''}</span>
                <button className="btn btn-danger btn-sm" onClick={() => remove(b.id)}>Remove karo</button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
