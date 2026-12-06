import React, { useEffect, useState } from 'react';
import { getExams, getTopicQuiz } from '../api.js';

const CATEGORY_ORDER = ['JEE', 'NEET', 'Railways', 'SSC', 'Banking'];

export default function TopicPractice({ user, onStart, onBack }) {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState(user?.targetExam || '');
  const [subject, setSubject] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getExams()
      .then((res) => setExams(res.exams || []))
      .catch((err) => setError(err.message || 'Exam list load nahi hui.'))
      .finally(() => setLoading(false));
  }, []);

  const exam = exams.find((e) => e.id === examId);

  const start = async (e) => {
    e.preventDefault();
    if (!examId) return setError('Exam chuno.');
    if (!subject) return setError('Subject chuno.');
    setError('');
    setBusy(true);
    try {
      const quiz = await getTopicQuiz(examId, subject);
      onStart(quiz, exam);
    } catch (err) {
      setError(err.message || 'Topic quiz load nahi hua. Pass active hai na check karo.');
    } finally {
      setBusy(false);
    }
  };

  const grouped = CATEGORY_ORDER.map((cat) => ({
    cat,
    list: exams.filter((x) => x.category === cat),
  })).filter((g) => g.list.length > 0);

  return (
    <div className="container narrow">
      <div className="card">
        <h2>🎯 Topic Practice</h2>
        <p className="muted">Ek subject chuno — 15 questions ka chhota quiz milega. Kamzor topic ko strong banao.</p>
        {error && <div className="error-box">{error}</div>}
        {loading ? (
          <p className="muted center">Load ho raha hai…</p>
        ) : (
          <form onSubmit={start}>
            <div className="field">
              <label htmlFor="tp-exam">Exam</label>
              <select id="tp-exam" value={examId} onChange={(e) => { setExamId(e.target.value); setSubject(''); }}>
                <option value="">— Exam chuno —</option>
                {grouped.map((g) => (
                  <optgroup key={g.cat} label={g.cat}>
                    {g.list.map((ex) => (
                      <option key={ex.id} value={ex.id}>{ex.name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="tp-subject">Subject</label>
              <select id="tp-subject" value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!exam}>
                <option value="">— Subject chuno —</option>
                {(exam?.subjects || []).map((s) => (
                  <option key={s.name} value={s.name}>{s.name} ({s.count} Q)</option>
                ))}
              </select>
              <div className="hint">15 questions • time limit exam pattern ke hisaab se.</div>
            </div>
            <button className="btn btn-gold btn-block" type="submit" disabled={busy}>
              {busy ? 'Quiz ban raha hai…' : 'Practice Shuru Karo'}
            </button>
          </form>
        )}
        <button className="link-btn mt" onClick={onBack}>← Dashboard wapas</button>
      </div>
    </div>
  );
}
