import React, { useEffect, useState } from 'react';
import { getExams, getMyProfile, saveProfile } from '../api.js';

export const CATEGORY_ORDER = ['JEE', 'NEET', 'UPSC', 'State PCS', 'BPSC', 'SSC', 'Railways', 'Banking'];

export function groupExams(exams) {
  const grouped = CATEGORY_ORDER.map((cat) => ({
    cat,
    list: exams.filter((e) => e.category === cat),
  })).filter((g) => g.list.length > 0);
  exams.forEach((e) => {
    if (!CATEGORY_ORDER.includes(e.category) && !grouped.find((g) => g.cat === e.category)) {
      grouped.push({ cat: e.category, list: exams.filter((x) => x.category === e.category) });
    }
  });
  return grouped;
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

// mode: 'onboarding' (first-time setup) | 'view' (profile page with edit)
export default function Profile({ user, mode = 'onboarding', onSaved, onBack, onNeedPass }) {
  const [exams, setExams] = useState([]);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [dob, setDob] = useState(user?.dob || '');
  const [category, setCategory] = useState('');
  const [targetExam, setTargetExam] = useState(user?.targetExam || '');
  const [selectedExams, setSelectedExams] = useState(user?.selectedExams || []);
  const [editing, setEditing] = useState(mode === 'onboarding');
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getExams()
      .then((res) => {
        const list = res.exams || [];
        setExams(list);
        const current = list.find((e) => e.id === (user?.targetExam || ''));
        if (current) setCategory(current.category);
      })
      .catch((err) => setError(err.message || 'Could not load the exam list.'))
      .finally(() => setLoading(false));
    if (mode === 'view') {
      getMyProfile().then(setMe).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const grouped = groupExams(exams);
  const subExams = exams.filter((e) => e.category === category);
  const examName = (id) => exams.find((e) => e.id === id)?.name || id;

  const chooseCategory = (cat) => {
    setCategory(cat);
    const first = exams.find((e) => e.category === cat);
    if (first) setTargetExam(first.id);
  };

  const toggleSelected = (id) => {
    setSelectedExams((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Please enter your name.');
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter a valid email address.');
    if (!targetExam) return setError('Please choose your target exam.');
    setError('');
    setBusy(true);
    try {
      const res = await saveProfile({
        name: name.trim(),
        email: email.trim(),
        dob: dob || null,
        targetExam,
        selectedExams: [...new Set([targetExam, ...selectedExams])],
      });
      if (mode === 'view') {
        setEditing(false);
        getMyProfile().then(setMe).catch(() => {});
      }
      onSaved && onSaved(res.user);
    } catch (err) {
      setError(err.message || 'Could not save your profile. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const form = (
    <form onSubmit={submit}>
      <div className="field">
        <label htmlFor="name">Full Name</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your full name" />
      </div>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </div>
      <div className="field">
        <label htmlFor="dob">Date of Birth</label>
        <input id="dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="category">Which exam are you preparing for?</label>
        <select id="category" value={category} onChange={(e) => chooseCategory(e.target.value)}>
          <option value="">— Select exam —</option>
          {grouped.map((g) => (
            <option key={g.cat} value={g.cat}>{g.cat}</option>
          ))}
        </select>
        <div className="hint">Your home screen will show tests for this exam first. You can view all exams any time.</div>
      </div>
      {category && (
        <div className="field">
          <label>{category} — choose your paper</label>
          <div className="subexam-row">
            {subExams.map((ex) => (
              <button
                type="button"
                key={ex.id}
                className={`subexam-chip ${targetExam === ex.id ? 'active' : ''}`}
                onClick={() => setTargetExam(ex.id)}
              >
                {ex.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="field">
        <label>Also interested in (optional)</label>
        <div className="subexam-row">
          {grouped.map((g) => {
            const ids = g.list.map((e) => e.id);
            const active = ids.some((id) => selectedExams.includes(id));
            return (
              <button
                type="button"
                key={g.cat}
                className={`subexam-chip ${active ? 'active' : ''}`}
                onClick={() => {
                  if (active) setSelectedExams((prev) => prev.filter((id) => !ids.includes(id)));
                  else setSelectedExams((prev) => [...new Set([...prev, ids[0]])]);
                }}
              >
                {g.cat}
              </button>
            );
          })}
        </div>
      </div>
      <button className="btn btn-gold btn-block" type="submit" disabled={busy}>
        {busy ? 'Saving…' : mode === 'onboarding' ? 'Save and Continue' : 'Save Changes'}
      </button>
      {mode === 'view' && (
        <button type="button" className="link-btn mt" onClick={() => setEditing(false)}>Cancel</button>
      )}
    </form>
  );

  if (mode === 'onboarding') {
    return (
      <div className="container narrow">
        <div className="card">
          <div className="center">
            <img src="/owl.svg" alt="MockMantra owl" style={{ width: 64, height: 64 }} />
            <h2>Create Your Profile</h2>
            <p className="muted">Tell us your target exam — your home screen will open with that exam's tests. No payment is needed to explore the app.</p>
          </div>
          {error && <div className="error-box">{error}</div>}
          {loading ? <p className="muted center">Loading exam list…</p> : form}
        </div>
      </div>
    );
  }

  const pass = me?.pass;
  const perf = me?.performance;
  const profileUser = me?.user || user;

  return (
    <div className="container narrow">
      <div className="row space-between mb">
        <h2 style={{ margin: 0, color: 'var(--navy-dark)' }}>My Profile</h2>
        <button className="btn btn-outline btn-sm" onClick={onBack}>← Dashboard</button>
      </div>
      {error && <div className="error-box">{error}</div>}

      <div className="card">
        <div className="profile-head">
          <span className="avatar">{(profileUser?.name || 'S').trim().charAt(0).toUpperCase()}</span>
          <div>
            <h3 style={{ margin: 0 }}>{profileUser?.name || 'Student'}</h3>
            <div className="muted small">+91 {profileUser?.phone || '—'}</div>
          </div>
        </div>
        <div className="mt">
          <div className="kv-row"><span className="k">Date of Birth</span><span className="v">{profileUser?.dob ? fmtDate(profileUser.dob) : 'Not added'}</span></div>
          <div className="kv-row"><span className="k">Email</span><span className="v">{profileUser?.email || '—'}</span></div>
          <div className="kv-row"><span className="k">Target Exam</span><span className="v">{examName(profileUser?.targetExam)}</span></div>
          <div className="kv-row">
            <span className="k">Selected Exams</span>
            <span className="v">{(profileUser?.selectedExams || []).map(examName).join(', ') || '—'}</span>
          </div>
        </div>
        {!editing && (
          <button className="btn btn-outline btn-sm mt" onClick={() => setEditing(true)}>Edit Profile</button>
        )}
        {editing && (loading ? <p className="muted center">Loading…</p> : form)}
      </div>

      <div className="card">
        <h3>My Pass</h3>
        {pass?.active ? (
          <>
            <div className="kv-row"><span className="k">Plan</span><span className="v">₹{pass.priceRupees} — {pass.durationDays} day{pass.durationDays === 1 ? '' : 's'}</span></div>
            <div className="kv-row"><span className="k">Activated On</span><span className="v">{fmtDate(pass.activatedAt)}</span></div>
            <div className="kv-row"><span className="k">Valid Till</span><span className="v">{fmtDate(pass.expiresAt)}</span></div>
            <div className="kv-row"><span className="k">Days Left</span><span className="v">{pass.daysLeft} day{pass.daysLeft === 1 ? '' : 's'}</span></div>
          </>
        ) : (
          <>
            <p className="muted" style={{ margin: '0 0 10px' }}>
              No active pass. One test in every exam is free — unlock everything from ₹9.
            </p>
            <button className="btn btn-gold btn-sm" onClick={onNeedPass}>View Plans</button>
          </>
        )}
      </div>

      <div className="card">
        <h3>My Performance</h3>
        {perf ? (
          <>
            <div className="stat-grid" style={{ marginTop: 0 }}>
              <div className="stat"><div className="v">{perf.totalAttempts}</div><div className="l">Tests Attempted</div></div>
              <div className="stat"><div className="v">{perf.avgScorePct}%</div><div className="l">Average Score</div></div>
              <div className="stat"><div className="v">{perf.avgAccuracy}%</div><div className="l">Average Accuracy</div></div>
              <div className="stat"><div className="v">🔥 {perf.streak}</div><div className="l">Day Streak</div></div>
            </div>
            {(perf.byExam || []).map((b) => (
              <div className="kv-row" key={b.exam}>
                <span className="k">{b.examName}</span>
                <span className="v">{b.attempts} attempts • {b.avgAccuracy}% accuracy</span>
              </div>
            ))}
            {perf.totalAttempts === 0 && (
              <p className="muted small">No tests attempted yet. Start with the free Mock Test 1 in your target exam.</p>
            )}
          </>
        ) : (
          <p className="muted">Loading performance…</p>
        )}
      </div>
    </div>
  );
}
