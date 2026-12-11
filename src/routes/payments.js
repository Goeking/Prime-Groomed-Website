import crypto from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { db } from '../db.js';
import { config } from '../config.js';
import { validate } from '../middleware/validate.js';
import { orderSchema } from '../schemas.js';
import { HttpError, wrap } from '../utils/http.js';
import { buildOrder, markOrderPaid } from '../services/orders.js';
import { initializeTransaction, verifyTransaction, verifyWebhookSignature } from '../services/paystack.js';

export const orderRouter = Router();

const checkoutLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false });

// 1. Create a pending order with server-calculated totals, then start the Paystack transaction
orderRouter.post('/', checkoutLimiter, validate(orderSchema), wrap(async (req, res) => {
  const { items, customer } = req.body;
  const { totalKobo, lines } = buildOrder(items);
  const reference = `PGC-${crypto.randomBytes(12).toString('base64url')}`;

  db.prepare(`
    INSERT INTO orders (reference, customer_name, email, phone, address, items_json, amount_kobo, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
  `).run(reference, customer.name, customer.email, customer.phone, customer.address, JSON.stringify(lines), totalKobo);

  let init;
  try {
    init = await initializeTransaction({
      email: customer.email,
      amountKobo: totalKobo,
      reference,
      callbackUrl: `${config.baseUrl}/order-status.html?reference=${reference}`,
    });
  } catch (err) {
    db.prepare("UPDATE orders SET status = 'failed' WHERE reference = ?").run(reference);
    console.error('[paystack:initialize]', err.message);
    throw new HttpError(502, 'Payment could not be started. Please try again.');
  }

  res.status(201).json({ reference, authorizationUrl: init.data.authorization_url });
}));

// 2. Frontend polls this after returning from Paystack. It re-verifies server-side.
orderRouter.get('/:reference', wrap(async (req, res) => {
  const ref = req.params.reference;
  if (!/^PGC-[A-Za-z0-9_-]{16,64}$/.test(ref)) throw new HttpError(400, 'Invalid reference');

  let order = db.prepare('SELECT reference, status, amount_kobo FROM orders WHERE reference = ?').get(ref);
  if (!order) throw new HttpError(404, 'Order not found');

  if (order.status === 'pending') {
    const tx = await verifyTransaction(ref).catch(() => null);
    if (tx?.data?.status === 'success') markOrderPaid(ref, tx.data.amount, tx.data.id);
    order = db.prepare('SELECT reference, status, amount_kobo FROM orders WHERE reference = ?').get(ref);
  }
  res.json({ reference: order.reference, status: order.status, amount: order.amount_kobo });
}));

// 3. Paystack webhook: the authoritative confirmation, even if the customer closes the tab
export function paystackWebhook(req, res) {
  if (!verifyWebhookSignature(req.body, req.get('x-paystack-signature'))) {
    return res.sendStatus(401);
  }
  let event;
  try {
    event = JSON.parse(req.body.toString('utf8'));
  } catch {
    return res.sendStatus(400);
  }
  if (event.event === 'charge.success') {
    markOrderPaid(event.data.reference, event.data.amount, event.data.id);
  }
  res.sendStatus(200);
}