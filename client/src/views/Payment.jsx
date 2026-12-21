import React, { useEffect, useState } from 'react';
import { activatePass, createOrder, getExams, getPlans } from '../api.js';

const FALLBACK_PLANS = [
  { id: 'day', label: '1 Day', priceRupees: 9, durationDays: 1 },
  { id: 'week', label: '1 Week', priceRupees: 29, durationDays: 7 },
  { id: 'month', label: '1 Month', priceRupees: 49, durationDays: 30 },
  { id: 'quarter', label: '3 Months', priceRupees: 99, durationDays: 90 },
];

export default function Payment({ user, onActivated, onBackToDashboard }) {
  const [plans, setPlans] = useState(FALLBACK_PLANS);
  const [selected, setSelected] = useState('month');
  const [examName, setExamName] = useState(user?.targetExam || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rzpNote, setRzpNote] = useState('');

  useEffect(() => {
    getPlans().then((res) => { if (res.plans?.length) setPlans(res.plans); }).catch(() => {});
    if (user?.targetExam) {
      getExams()
        .then((res) => {
          const ex = (res.exams || []).find((e) => e.id === user.targetExam);
          if (ex) setExamName(ex.name);
        })
        .catch(() => {});
    }
    if (!document.querySelector('script[src*="checkout.razorpay.com"]')) {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.async = true;
      document.body.appendChild(s);
    }
  }, [user]);

  const plan = plans.find((p) => p.id === selected) || plans[0];

  const pay = async () => {
    setError('');
    setRzpNote('');
    setBusy(true);
    try {
      const order = await createOrder(plan.id);
      if (order.demo) {
        const res = await activatePass('demo', null, null, plan.id);
        onActivated(res.passExpiresAt, res.pass);
        return;
      }
      if (typeof window.Razorpay === 'undefined') {
        setRzpNote('The Razorpay Checkout script did not load. Please refresh the page and try again.');
        setBusy(false);
        return;
      }
      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'MockMantra',
        description: `MockMantra Pass — ${plan.label} (₹${plan.priceRupees})`,
        order_id: order.orderId,
        prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone || '' },
        theme: { color: '#0d2c4a' },
        handler: async (response) => {
          try {
            const res = await activatePass(
              'razorpay',
              response.razorpay_payment_id,
              response.razorpay_order_id,
              plan.id,
              response.razorpay_signature
            );
            onActivated(res.passExpiresAt, res.pass);
          } catch (err) {
            setError(err.message || 'Payment succeeded but the pass could not be activated. Please contact support.');
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setRzpNote('Payment cancelled. You can try again any time — the free test stays open.');
            setBusy(false);
          },
        },
      };
      new window.Razorpay(options).open();
    } catch (err) {
      setError(err.message || 'Could not activate the pass. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className="container narrow">
      <div className="card center">
        <img src="/owl.svg" alt="MockMantra owl" style={{ width: 72, height: 72 }} />
        <h2>Unlock All Tests</h2>
        <p className="muted">
          One test in every exam is free. A pass unlocks all test series, quizzes,
          current affairs and topic practice for {examName || 'your exam'} and every other exam.
        </p>

        <div className="plan-grid">
          {plans.map((p) => (
            <button
              key={p.id}
              className={`plan-card ${selected === p.id ? 'selected' : ''}`}
              onClick={() => setSelected(p.id)}
              aria-pressed={selected === p.id}
            >
              {p.id === 'month' && <span className="plan-badge">Most Popular</span>}
              {p.id === 'quarter' && <span className="plan-badge">Best Value</span>}
              <div className="plan-price">₹{p.priceRupees}</div>
              <div className="plan-label">{p.label}</div>
              <div className="plan-per">₹{(p.priceRupees / p.durationDays).toFixed(2)}/day</div>
            </button>
          ))}
        </div>

        <div style={{ textAlign: 'left', background: 'var(--bg)', borderRadius: 10, padding: 14, margin: '12px 0' }}>
          <div className="row space-between"><span className="muted">Name</span><b>{user?.name || '—'}</b></div>
          <div className="row space-between"><span className="muted">Mobile</span><b>+91 {user?.phone || '—'}</b></div>
          <div className="row space-between"><span className="muted">Target Exam</span><b>{examName || '—'}</b></div>
          <div className="row space-between"><span className="muted">Selected Plan</span><b>₹{plan.priceRupees} — {plan.label}</b></div>
          <div className="row space-between"><span className="muted">Total</span><b style={{ color: 'var(--navy-dark)', fontSize: '1.15rem' }}>₹{plan.priceRupees}</b></div>
        </div>

        {error && <div className="error-box">{error}</div>}
        {rzpNote && <div className="info-box">{rzpNote}</div>}

        <button className="btn btn-gold btn-block" onClick={pay} disabled={busy}>
          {busy ? 'Please wait…' : `Pay ₹${plan.priceRupees} — Activate ${plan.label} Pass`}
        </button>
        <p className="small muted mt">
          Demo mode is active until Razorpay keys are added — no real money is charged in demo mode.
        </p>

        {onBackToDashboard && (
          <button className="link-btn mt" onClick={onBackToDashboard}>Not now — continue with the free test</button>
        )}
      </div>
    </div>
  );
}
