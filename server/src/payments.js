// MockMantra — payments (Rs 10 day pass).
// DEMO mode (default): no gateway is called; the pass activates instantly.
// To go live: set RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET in .env and the
// frontend will open Razorpay Checkout with a real order. Amount is fixed:
// Rs 10.00 = 1000 paise. No real keys are stored in this repo.

import crypto from 'node:crypto';

export const PASS_PRICE_PAISE = 1000; // Rs 10
export const PASS_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

function razorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function paymentsMode() {
  return razorpayConfigured() ? 'razorpay' : 'demo';
}

/** Create an order. Demo: returns { demo: true }. Live: Razorpay order. */
export async function createOrder() {
  if (!razorpayConfigured()) {
    return { demo: true, amount: PASS_PRICE_PAISE, currency: 'INR' };
  }
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64'),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ amount: PASS_PRICE_PAISE, currency: 'INR', receipt: `mm-${Date.now()}`, notes: { product: 'MockMantra Day Pass' } })
  });
  if (!res.ok) throw new Error(`Razorpay order error ${res.status}`);
  const order = await res.json();
  return { demo: false, orderId: order.id, keyId: process.env.RAZORPAY_KEY_ID, amount: PASS_PRICE_PAISE, currency: 'INR' };
}

/** Verify a Razorpay payment signature (HMAC-SHA256). Demo payments skip this. */
export function verifyRazorpayPayment(orderId, paymentId, signature) {
  if (!razorpayConfigured()) return false;
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(signature)));
}
