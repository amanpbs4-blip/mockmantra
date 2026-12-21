// MockMantra — payments (pass plans).
// DEMO mode (default): no gateway is called; the pass activates instantly.
// To go live: set RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET in .env and the
// frontend will open Razorpay Checkout with a real order for the chosen
// plan amount. No real keys are stored in this repo.

import crypto from 'node:crypto';

const DAY_MS = 24 * 60 * 60 * 1000;

// Pass plans (Aman, 21 Dec 2026): Rs 9/day, Rs 29/week, Rs 49/month,
// Rs 99/3 months. Duration in days; amount in paise for Razorpay.
export const PASS_PLANS = [
  { id: 'day', label: '1 Day', priceRupees: 9, amountPaise: 900, durationDays: 1 },
  { id: 'week', label: '1 Week', priceRupees: 29, amountPaise: 2900, durationDays: 7 },
  { id: 'month', label: '1 Month', priceRupees: 49, amountPaise: 4900, durationDays: 30 },
  { id: 'quarter', label: '3 Months', priceRupees: 99, amountPaise: 9900, durationDays: 90 }
];

export function getPlan(id) {
  return PASS_PLANS.find((p) => p.id === id) || PASS_PLANS[0];
}

// Back-compat constants (older code paths): the 1-day plan.
export const PASS_PRICE_PAISE = PASS_PLANS[0].amountPaise;
export const PASS_DURATION_MS = DAY_MS;

function razorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function paymentsMode() {
  return razorpayConfigured() ? 'razorpay' : 'demo';
}

/** Create an order for a plan. Demo: returns { demo: true }. Live: Razorpay order. */
export async function createOrder(planId) {
  const plan = getPlan(planId);
  if (!razorpayConfigured()) {
    return { demo: true, planId: plan.id, amount: plan.amountPaise, currency: 'INR' };
  }
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64'),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      amount: plan.amountPaise, currency: 'INR',
      receipt: `mm-${plan.id}-${Date.now()}`,
      notes: { product: `MockMantra Pass ${plan.label}`, planId: plan.id }
    })
  });
  if (!res.ok) throw new Error(`Razorpay order error ${res.status}`);
  const order = await res.json();
  return { demo: false, planId: plan.id, orderId: order.id, keyId: process.env.RAZORPAY_KEY_ID, amount: plan.amountPaise, currency: 'INR' };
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
