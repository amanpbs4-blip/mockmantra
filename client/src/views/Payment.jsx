import React, { useEffect, useState } from 'react';
import { activatePass, createOrder, getExams } from '../api.js';

export default function Payment({ user, onActivated, onBackToDashboard }) {
  const [order, setOrder] = useState(null);
  const [examName, setExamName] = useState(user?.targetExam || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rzpNote, setRzpNote] = useState('');

  useEffect(() => {
    createOrder()
      .then((res) => setOrder(res))
      .catch((err) => setError(err.message || 'Order create nahi hua. Dobara try karo.'))
      .finally(() => setLoading(false));
    if (user?.targetExam) {
      getExams()
        .then((res) => {
          const ex = (res.exams || []).find((e) => e.id === user.targetExam);
          if (ex) setExamName(ex.name);
        })
        .catch(() => {});
    }
    // Load Razorpay checkout script if keys mode is used (harmless in demo).
    if (!document.querySelector('script[src*="checkout.razorpay.com"]')) {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.async = true;
      document.body.appendChild(s);
    }
  }, [user]);

  const activateDemo = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await activatePass('demo');
      onActivated(res.passExpiresAt);
    } catch (err) {
      setError(err.message || 'Pass activate nahi hua. Dobara try karo.');
    } finally {
      setBusy(false);
    }
  };

  const payWithRazorpay = () => {
    if (!order || order.demo) return activateDemo();
    if (typeof window.Razorpay === 'undefined') {
      setRzpNote('Razorpay Checkout script load nahi hua. Page refresh karke dobara try karo, ya demo mode use karo.');
      return;
    }
    const options = {
      key: order.keyId,
      amount: order.amount,
      currency: order.currency || 'INR',
      name: 'MockMantra',
      description: '₹10 Day Pass — 24 hours unlimited tests',
      order_id: order.orderId,
      prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone || '' },
      theme: { color: '#1e2a4a' },
      handler: async (response) => {
        setBusy(true);
        try {
          const res = await activatePass('razorpay', response.razorpay_payment_id, response.razorpay_order_id);
          onActivated(res.passExpiresAt);
        } catch (err) {
          setError(err.message || 'Payment hua, par pass activate nahi hua. Support se sampark karo.');
        } finally {
          setBusy(false);
        }
      },
      modal: { ondismiss: () => setRzpNote('Payment cancel kar diya. Jab chaaho dobara try karo.') },
    };
    const rzp = new window.Razorpay(options);
    rzp.open();
  };

  return (
    <div className="container narrow">
      <div className="card center">
        <img src="/owl.svg" alt="MockMantra owl" style={{ width: 72, height: 72 }} />
        <h2>₹10 Day Pass</h2>
        <p className="muted">24 hours unlimited — saare exams, saare tests, Daily Quiz, Topic Practice.</p>

        <div style={{ textAlign: 'left', background: 'var(--bg)', borderRadius: 10, padding: 14, margin: '12px 0' }}>
          <div className="row space-between"><span className="muted">Naam</span><b>{user?.name || '—'}</b></div>
          <div className="row space-between"><span className="muted">Mobile</span><b>+91 {user?.phone || '—'}</b></div>
          <div className="row space-between"><span className="muted">Target Exam</span><b>{examName || '—'}</b></div>
          <div className="row space-between"><span className="muted">Pass</span><b>₹10 — 24 hours</b></div>
          <div className="row space-between"><span className="muted">Total</span><b style={{ color: 'var(--navy-dark)', fontSize: '1.15rem' }}>₹10</b></div>
        </div>

        {error && <div className="error-box">{error}</div>}
        {rzpNote && <div className="info-box">{rzpNote}</div>}

        {loading ? (
          <p className="muted">Order ban raha hai…</p>
        ) : order?.demo ? (
          <>
            <div className="info-box" style={{ textAlign: 'left' }}>
              <b>Demo payment mode</b> — abhi Razorpay keys set nahi hain, isliye asli payment nahi lagega.
              "Demo se Pass Activate Karo" dabate hi 24-hour pass chalu ho jayega.
            </div>
            <button className="btn btn-gold btn-block" onClick={activateDemo} disabled={busy}>
              {busy ? 'Activate ho raha hai…' : 'Demo se Pass Activate Karo — ₹10'}
            </button>
          </>
        ) : (
          <>
            <button className="btn btn-gold btn-block" onClick={payWithRazorpay} disabled={busy}>
              {busy ? 'Please wait…' : '₹10 Pay Karo — Razorpay'}
            </button>
            <p className="small muted mt">Razorpay Checkout khulega — UPI / Card / NetBanking se pay karo. Payment ke baad pass turant activate hoga.</p>
          </>
        )}

        {onBackToDashboard && (
          <button className="link-btn mt" onClick={onBackToDashboard}>Baad mein lo — Dashboard dekho</button>
        )}
      </div>
    </div>
  );
}
