import { db } from '../db.js';
import { HttpError } from '../utils/http.js';

// Paystack minimum charge. Confirm the current value in Paystack's docs.
const MIN_CHARGE_KOBO = 5000;

// Prices are always read from the database. The client never sends a price.
export function buildOrder(items) {
  const ids = items.map(i => i.productId);
  const marks = ids.map(() => '?').join(',');
  const rows = db.prepare(
    `SELECT id, name, price_kobo, stock FROM products WHERE active = 1 AND id IN (${marks})`
  ).all(...ids);
  const byId = new Map(rows.map(r => [r.id, r]));

  let totalKobo = 0;
  const lines = items.map(({ productId, qty }) => {
    const p = byId.get(productId);
    if (!p) throw new HttpError(400, 'One or more products are no longer available');
    if (p.stock < qty) throw new HttpError(409, `Only ${p.stock} left of ${p.name}`);
    totalKobo += p.price_kobo * qty;
    return { productId: p.id, name: p.name, qty, unitKobo: p.price_kobo };
  });

  if (totalKobo < MIN_CHARGE_KOBO) throw new HttpError(400, 'Minimum order is ₦50');
  return { totalKobo, lines };
}

// Idempotent: safe to call from both the verify endpoint and the webhook.
export function markOrderPaid(reference, paidKobo, paystackId) {
  return db.transaction(() => {
    const order = db.prepare('SELECT * FROM orders WHERE reference = ?').get(reference);
    if (!order) return { ok: false, reason: 'not_found' };
    if (['paid', 'fulfilled', 'review'].includes(order.status)) return { ok: true, status: order.status };

    if (Number(paidKobo) !== order.amount_kobo) {
      db.prepare("UPDATE orders SET status = 'mismatch', paystack_id = ? WHERE id = ?")
        .run(String(paystackId), order.id);
      return { ok: false, reason: 'amount_mismatch' };
    }

    const items = JSON.parse(order.items_json);
    const getStock = db.prepare('SELECT stock FROM products WHERE id = ?');
    const short = items.some(it => (getStock.get(it.productId)?.stock ?? -1) < it.qty);
    if (short) {
      // Money was received but stock is gone. Flag for manual refund or restock.
      db.prepare("UPDATE orders SET status = 'review', paystack_id = ?, paid_at = datetime('now') WHERE id = ?")
        .run(String(paystackId), order.id);
      return { ok: true, status: 'review' };
    }

    const dec = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
    for (const it of items) dec.run(it.qty, it.productId);
    db.prepare("UPDATE orders SET status = 'paid', paystack_id = ?, paid_at = datetime('now') WHERE id = ?")
      .run(String(paystackId), order.id);
    return { ok: true, status: 'paid' };
  })();
}