import React, { useEffect, useState } from 'react';
import { getExams, saveProfile } from '../api.js';

const CATEGORY_ORDER = ['JEE', 'NEET', 'Railways', 'SSC', 'Banking'];

export default function Profile({ user, onSaved }) {
  const [exams, setExams] = useState([]);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [targetExam, setTargetExam] = useState(user?.targetExam || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getExams()
      .then((res) => setExams(res.exams || []))
      .catch((err) => setError(err.message || 'Exam list load nahi hui.'))
      .finally(() => setLoading(false));
  }, []);

  const grouped = CATEGORY_ORDER.map((cat) => ({
    cat,
    list: exams.filter((e) => e.category === cat),
  })).filter((g) => g.list.length > 0);
  // Any category not in the known order still shows up.
  exams.forEach((e) => {
    if (!CATEGORY_ORDER.includes(e.category) && !grouped.find((g) => g.cat === e.category)) {
      grouped.push({ cat: e.category, list: exams.filter((x) => x.category === e.category) });
    }
  });

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Apna naam daalo.');
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Sahi email daalo.');
    if (!targetExam) return setError('Target exam chuno.');
    setError('');
    setBusy(true);
    try {
      const res = await saveProfile({ name: name.trim(), email: email.trim(), targetExam });
      onSaved(res.user);
    } catch (err) {
      setError(err.message || 'Profile save nahi hui. Dobara try karo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container narrow">
      <div className="card">
        <div className="center">
          <img src="/owl.svg" alt="MockMantra owl" style={{ width: 64, height: 64 }} />
          <h2>Apni Profile Banao</h2>
          <p className="muted">Ye details tumhare tests aur Daily Quiz ke liye use hongi.</p>
        </div>
        {error && <div className="error-box">{error}</div>}
        {loading ? (
          <p className="muted center">Exam list load ho rahi hai…</p>
        ) : (
          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="name">Poora Naam</label>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Aman Singh" />
            </div>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="aman@example.com" />
            </div>
            <div className="field">
              <label htmlFor="targetExam">Target Exam</label>
              <select id="targetExam" value={targetExam} onChange={(e) => setTargetExam(e.target.value)}>
                <option value="">— Exam chuno —</option>
                {grouped.map((g) => (
                  <optgroup key={g.cat} label={g.cat}>
                    {g.list.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} — {ex.totalQ} questions, {ex.durationMin} min
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <div className="hint">Daily Quiz tumhare target exam se aayega.</div>
            </div>
            <button className="btn btn-gold btn-block" type="submit" disabled={busy}>
              {busy ? 'Save ho raha hai…' : 'Save Karo aur Aage Badho'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
