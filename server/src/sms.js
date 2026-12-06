// MockMantra — OTP delivery.
// DEMO mode (default): no SMS is sent; the code is returned to the caller and
// shown on screen. Set DEMO_OTP=false and configure ONE provider below to
// send real SMS. No real keys are stored in this repo — use .env (see .env.example).

function demoMode() {
  return process.env.DEMO_OTP !== 'false';
}

async function sendViaMsg91(phone, code) {
  const authKey = process.env.MSG91_AUTH_KEY;
  const templateId = process.env.MSG91_TEMPLATE_ID;
  if (!authKey) return null;
  const url = 'https://control.msg91.com/api/v5/otp?' +
    new URLSearchParams({ template_id: templateId || '', mobile: `91${phone}`, authkey: authKey, otp: code });
  const res = await fetch(url, { method: 'POST' });
  if (!res.ok) throw new Error(`MSG91 error ${res.status}`);
  return { provider: 'msg91' };
}

async function sendViaTwilio(phone, code) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  if (!sid || !token || !from) return null;
  const url = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`;
  const body = new URLSearchParams({ To: `+91${phone}`, From: from, Body: `MockMantra login OTP: ${code}. Valid for 5 minutes. Do not share it.` });
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  if (!res.ok) throw new Error(`Twilio error ${res.status}`);
  return { provider: 'twilio' };
}

/**
 * Send an OTP. Returns { demo: true } in demo mode (caller shows the code),
 * or { demo: false, provider } when a real SMS was sent.
 */
export async function sendOtpSms(phone, code) {
  if (demoMode()) return { demo: true };
  const viaMsg91 = await sendViaMsg91(phone, code).catch((e) => { throw e; });
  if (viaMsg91) return { demo: false, ...viaMsg91 };
  const viaTwilio = await sendViaTwilio(phone, code).catch((e) => { throw e; });
  if (viaTwilio) return { demo: false, ...viaTwilio };
  // No provider configured — fall back to demo rather than failing login.
  console.warn('[otp] No SMS provider configured; falling back to demo OTP.');
  return { demo: true };
}

export { demoMode };
