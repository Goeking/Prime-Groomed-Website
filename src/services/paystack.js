import crypto from 'node:crypto';
import { config } from '../config.js';

const BASE = 'https://api.paystack.co';

async function call(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      Authorization: `Bearer ${config.paystack.secret}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status !== true) {
    throw new Error(`Paystack ${res.status}: ${json.message || 'request failed'}`);
  }
  return json;
}

export const initializeTransaction = ({ email, amountKobo, reference, callbackUrl }) =>
  call('/transaction/initialize', {
    method: 'POST',
    body: { email, amount: amountKobo, reference, callback_url: callbackUrl, currency: 'NGN' },
  });

export const verifyTransaction = reference =>
  call(`/transaction/verify/${encodeURIComponent(reference)}`);

// Paystack signs the raw body with HMAC-SHA512 using your secret key
export function verifyWebhookSignature(rawBody, signature) {
  if (!Buffer.isBuffer(rawBody) || !signature) return false;
  const expected = crypto.createHmac('sha512', config.paystack.secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}