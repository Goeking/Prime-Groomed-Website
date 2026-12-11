import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { db } from '../db.js';
import { config } from '../config.js';
import { validate } from '../middleware/validate.js';
import { bookingSchema } from '../schemas.js';
import { HttpError } from '../utils/http.js';

export const publicRouter = Router();

const bookingLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });

publicRouter.get('/config', (req, res) => {
  res.json({
    paystackPublicKey: config.paystack.publicKey,
    phone: config.contact.phone,
    whatsapp: config.contact.whatsapp,
    email: config.contact.email,
  });
});

publicRouter.get('/products', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category.slice(0, 50) : null;
  const base = `SELECT id, name, description, category, price_kobo, image_url, featured, stock
                FROM products WHERE active = 1`;
  const rows = category
    ? db.prepare(`${base} AND category = ? ORDER BY name`).all(category)
    : db.prepare(`${base} ORDER BY name`).all();
  // Exact stock is hidden from the public; only availability is shown
  res.json(rows.map(({ stock, featured, ...p }) => ({ ...p, featured: !!featured, inStock: stock > 0 })));
});

publicRouter.get('/services', (req, res) => {
  res.json(db.prepare(
    'SELECT id, name, description, duration_min, price_kobo FROM services WHERE active = 1 ORDER BY id'
  ).all());
});

publicRouter.post('/bookings', bookingLimiter, validate(bookingSchema), (req, res) => {
  const b = req.body;
  const service = db.prepare('SELECT id FROM services WHERE id = ? AND active = 1').get(b.serviceId);
  if (!service) throw new HttpError(400, 'Selected service is unavailable');

  const result = db.prepare(`
    INSERT INTO bookings (service_id, name, email, phone, preferred_date, preferred_time, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(b.serviceId, b.name, b.email, b.phone, b.date, b.time, b.notes);

  res.status(201).json({
    id: Number(result.lastInsertRowid),
    message: 'Booking request received. We will confirm by phone or WhatsApp shortly.',
  });
});