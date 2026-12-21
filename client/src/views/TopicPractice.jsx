import React, { useEffect, useState } from 'react';
import { getExams, getTopicQuiz } from '../api.js';

const CATEGORY_ORDER = ['JEE', 'NEET', 'UPSC', 'State PCS', 'BPSC', 'SSC', 'Railways', 'Banking'];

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
      .catch((err) => setError(err.message || 'Could not load the exam list.'))
      .finally(() => setLoading(false));
  }, []);

  const exam = exams.find((e) => e.id === examId);

  const start = async (e) => {
    e.preventDefault();
    if (!examId) return setError('Please select an exam.');
    if (!subject) return setError('Please select a subject.');
    setError('');
    setBusy(true);
    try {
      const quiz = await getTopicQuiz(examId, subject);
      onStart(quiz, exam);
    } catch (err) {
      setError(err.message || 'Could not load the topic quiz. Locked quizzes need an active pass.');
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
        <p className="muted">Choose a subject for a focused 15-question quiz and turn weak topics into strong ones.</p>
        {error && <div className="error-box">{error}</div>}
        {loading ? (
          <p className="muted center">Loading…</p>
        ) : (
          <form onSubmit={start}>
            <div className="field">
              <label htmlFor="tp-exam">Exam</label>
              <select id="tp-exam" value={examId} onChange={(e) => { setExamId(e.target.value); setSubject(''); }}>
                <option value="">— Select exam —</option>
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
                <option value="">— Select subject —</option>
                {(exam?.subjects || []).map((s) => (
                  <option key={s.name} value={s.name}>{s.name} ({s.count} Q)</option>
                ))}
              </select>
              <div className="hint">15 questions • timed as per the exam pattern.</div>
            </div>
            <button className="btn btn-gold btn-block" type="submit" disabled={busy}>
              {busy ? 'Preparing quiz…' : 'Start Practice'}
            </button>
          </form>
        )}
        <button className="link-btn mt" onClick={onBack}>← Back to Dashboard</button>
      </div>
    </div>
  );
}
