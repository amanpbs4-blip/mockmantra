import React, { useRef, useState } from 'react';
import { requestOtp, verifyOtp, setToken } from '../api.js';

const OTP_LEN = 6;

export default function Login({ onLoggedIn }) {
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState('phone'); // 'phone' | 'otp'
  const [otp, setOtp] = useState(Array(OTP_LEN).fill(''));
  const [demoOtp, setDemoOtp] = useState(null);
  const [expiresIn, setExpiresIn] = useState(300);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const inputsRef = useRef([]);

  const cleanPhone = (p) => p.replace(/\D/g, '').replace(/^91/, '').slice(0, 10);

  const sendOtp = async (e) => {
    e && e.preventDefault();
    const p = cleanPhone(phone);
    if (p.length !== 10) {
      setError('Sahi 10-digit mobile number daalo.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await requestOtp(p);
      setDemoOtp(res.demo ? res.otp || null : null);
      setExpiresIn(res.expiresInSec || 300);
      setStep('otp');
      setNotice(res.demo ? '' : 'OTP SMS se bheja gaya hai.');
      setTimeout(() => inputsRef.current[0] && inputsRef.current[0].focus(), 50);
    } catch (err) {
      setError(err.message || 'OTP bhejne mein problem hui. Dobara try karo.');
    } finally {
      setBusy(false);
    }
  };

  const onOtpChange = (i, val) => {
    const digit = val.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[i] = digit;
    setOtp(next);
    if (digit && i < OTP_LEN - 1) inputsRef.current[i + 1].focus();
  };

  const onOtpKey = (i, e) => {
    if (e.key === 'Backspace' && !otp[i] && i > 0) inputsRef.current[i - 1].focus();
  };

  const verify = async (e) => {
    e && e.preventDefault();
    const code = otp.join('');
    if (code.length !== OTP_LEN) {
      setError('Poora 6-digit OTP daalo.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await verifyOtp(cleanPhone(phone), code);
      if (res.token) setToken(res.token);
      onLoggedIn(res.user || null);
    } catch (err) {
      setError(err.message || 'Galat OTP. Dobara try karo.');
      setOtp(Array(OTP_LEN).fill(''));
      inputsRef.current[0] && inputsRef.current[0].focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="splash">
      <div className="splash-card">
        <img className="owl owl-float" src="/owl.svg" alt="MockMantra owl" />
        <h1>Mock<span>Mantra</span></h1>
        <p className="tag">Previous Year Papers + Mock Tests — JEE • NEET • Railways • SSC • Banking</p>

        {error && <div className="error-box">{error}</div>}
        {notice && <div className="success-box">{notice}</div>}

        {step === 'phone' ? (
          <form onSubmit={sendOtp}>
            <div className="field" style={{ textAlign: 'left' }}>
              <label htmlFor="phone">Mobile Number</label>
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                placeholder="98102 62081"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
              />
              <div className="hint">10-digit Indian mobile number. OTP se login hoga — password ki zaroorat nahi.</div>
            </div>
            <button className="btn btn-gold btn-block" type="submit" disabled={busy}>
              {busy ? 'OTP bhej rahe hain…' : 'OTP Bhejo'}
            </button>
            <p className="muted small mt">₹10 Day Pass — 24 hours unlimited tests. Pehle login karo, phir pass lo.</p>
          </form>
        ) : (
          <form onSubmit={verify}>
            <p className="muted" style={{ margin: '0 0 4px' }}>
              OTP bheja gaya: <b>+91 {cleanPhone(phone)}</b>
            </p>
            <div className="otp-boxes">
              {otp.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => (inputsRef.current[i] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={d}
                  onChange={(e) => onOtpChange(i, e.target.value)}
                  onKeyDown={(e) => onOtpKey(i, e)}
                  aria-label={`OTP digit ${i + 1}`}
                />
              ))}
            </div>
            {demoOtp && (
              <div className="demo-otp">
                Demo mode — tumhara OTP: <b>{demoOtp}</b>
                <div className="small muted">Demo mein OTP screen par dikhta hai. Production mein SMS se aayega.</div>
              </div>
            )}
            <p className="small muted">OTP {Math.floor(expiresIn / 60)} minute mein expire hoga.</p>
            <button className="btn btn-gold btn-block" type="submit" disabled={busy}>
              {busy ? 'Verify ho raha hai…' : 'Login Karo'}
            </button>
            <div className="row mt" style={{ justifyContent: 'center' }}>
              <button type="button" className="link-btn" onClick={sendOtp} disabled={busy}>
                OTP dobara bhejo
              </button>
              <button type="button" className="link-btn" onClick={() => { setStep('phone'); setError(''); setOtp(Array(OTP_LEN).fill('')); }}>
                Number badlo
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
