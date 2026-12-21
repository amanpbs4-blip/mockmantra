import React, { useRef, useState } from 'react';
import { requestOtp, verifyOtp, setToken } from '../api.js';

const OTP_LEN = 6;

export default function Login({ onLoggedIn }) {
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState('phone');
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
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await requestOtp(p);
      setDemoOtp(res.demo ? res.otp || null : null);
      setExpiresIn(res.expiresInSec || 300);
      setStep('otp');
      setNotice(res.demo ? '' : 'An OTP has been sent to your mobile number by SMS.');
      setTimeout(() => inputsRef.current[0] && inputsRef.current[0].focus(), 50);
    } catch (err) {
      setError(err.message || 'Could not send the OTP. Please try again.');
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
      setError('Please enter the complete 6-digit OTP.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await verifyOtp(cleanPhone(phone), code);
      if (res.token) setToken(res.token);
      onLoggedIn(res.user || null);
    } catch (err) {
      setError(err.message || 'Incorrect OTP. Please try again.');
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
        <p className="tag">Previous Year Papers + Mock Tests — JEE • NEET • UPSC • SSC • Railways • Banking</p>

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
                placeholder="Enter your 10-digit mobile number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
              />
              <div className="hint">Login with an OTP — no password needed. Explore the app free; one test in every exam is open without payment.</div>
            </div>
            <button className="btn btn-gold btn-block" type="submit" disabled={busy}>
              {busy ? 'Sending OTP…' : 'Send OTP'}
            </button>
            <p className="muted small mt">Pass plans start at ₹9 for 1 day — ₹29/week, ₹49/month, ₹99/3 months.</p>
          </form>
        ) : (
          <form onSubmit={verify}>
            <p className="muted" style={{ margin: '0 0 4px' }}>
              OTP sent to: <b>+91 {cleanPhone(phone)}</b>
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
                Demo mode — your OTP is: <b>{demoOtp}</b>
                <div className="small muted">In demo mode the OTP is shown on screen. In production it arrives by SMS.</div>
              </div>
            )}
            <p className="small muted">The OTP expires in {Math.floor(expiresIn / 60)} minutes.</p>
            <button className="btn btn-gold btn-block" type="submit" disabled={busy}>
              {busy ? 'Verifying…' : 'Login'}
            </button>
            <div className="row mt" style={{ justifyContent: 'center' }}>
              <button type="button" className="link-btn" onClick={sendOtp} disabled={busy}>
                Resend OTP
              </button>
              <button type="button" className="link-btn" onClick={() => { setStep('phone'); setError(''); setOtp(Array(OTP_LEN).fill('')); }}>
                Change Number
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
