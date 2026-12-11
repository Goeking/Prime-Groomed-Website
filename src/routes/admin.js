import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { db } from '../db.js';
import { config } from '../config.js';
import { validate } from '../middleware/validate.js';
import { requireAdmin, JWT_OPTS } from '../middleware/auth.js';
import {
  loginSchema, productCreate, productUpdate, serviceCreate, serviceUpdate,
  orderStatusSchema, bookingStatusSchema,
} from '../schemas.js';
import { HttpError, wrap, parseId } from '../utils/http.js';
import { updateRow, PRODUCT_COLS, SERVICE_COLS } from '../services/crud.js';

export const adminRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});

// Constant-time path even when the email does not exist (prevents account enumeration)
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

adminRouter.post('/login', loginLimiter, validate(loginSchema), wrap(async (req, res) => {
  const { email, password } = req.body;
  const admin = db.prepare('SELECT id, email, password_hash FROM admins WHERE email = ?').get(email);
  const valid = await bcrypt.compare(password, admin ? admin.password_hash : DUMMY_HASH);
  if (!admin || !valid) throw new HttpError(401, 'Invalid email or password');

  const token = jwt.sign({ sub: String(admin.id), email: admin.email }, config.jwtSecret, {
    ...JWT_OPTS, expiresIn: '2h',
  });
  res.cookie('pgc_admin', token, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'strict',
    maxAge: 2 * 60 * 60 * 1000,
    path: '/',
  });
  res.json({ email: admin.email });
}));

adminRouter.post('/logout', (req, res) => {
  res.clearCookie('pgc_admin', { path: '/' });
  res.json({ ok: true });
});

adminRouter.use(requireAdmin);
adminRouter.get('/me', (req, res) => res.json({ email: req.admin.email }));

// Products
adminRouter.get('/products', (req, res) => {
  res.json(db.prepare('SELECT * FROM products ORDER BY id DESC').all());
});
adminRouter.post('/products', validate(productCreate), (req, res) => {
  const p = req.body;
  const r = db.prepare(`
    INSERT INTO products (name, description, category, price_kobo, stock, image_url, featured, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(p.name, p.description, p.category, p.priceKobo, p.stock, p.imageUrl, +p.featured, +p.active);
  res.status(201).json({ id: Number(r.lastInsertRowid) });
});
adminRouter.patch('/products/:id', validate(productUpdate), (req, res) => {
  updateRow('products', PRODUCT_COLS, parseId(req.params.id), req.body);
  res.json({ ok: true });
});

// Services
adminRouter.get('/services', (req, res) => {
  res.json(db.prepare('SELECT * FROM services ORDER BY id DESC').all());
});
adminRouter.post('/services', validate(serviceCreate), (req, res) => {
  const s = req.body;
  const r = db.prepare(`
    INSERT INTO services (name, description, duration_min, price_kobo, active) VALUES (?, ?, ?, ?, ?)
  `).run(s.name, s.description, s.durationMin, s.priceKobo, +s.active);
  res.status(201).json({ id: Number(r.lastInsertRowid) });
});
adminRouter.patch('/services/:id', validate(serviceUpdate), (req, res) => {
  updateRow('services', SERVICE_COLS, parseId(req.params.id), req.body);
  res.json({ ok: true });
});

// Orders
adminRouter.get('/orders', (req, res) => {
  res.json(db.prepare(`
    SELECT id, reference, customer_name, email, phone, address, items_json, amount_kobo, status, paid_at, created_at
    FROM orders ORDER BY id DESC LIMIT 200
  `).all());
});
adminRouter.patch('/orders/:id', validate(orderStatusSchema), (req, res) => {
  updateRow('orders', { status: 'status' }, parseId(req.params.id), req.body);
  res.json({ ok: true });
});

// Bookings
adminRouter.get('/bookings', (req, res) => {
  res.json(db.prepare(`
    SELECT b.id, b.name, b.email, b.phone, b.preferred_date, b.preferred_time, b.notes, b.status,
           b.created_at, s.name AS service
    FROM bookings b JOIN services s ON s.id = b.service_id
    ORDER BY b.id DESC LIMIT 200
  `).all());
});
adminRouter.patch('/bookings/:id', validate(bookingStatusSchema), (req, res) => {
  updateRow('bookings', { status: 'status' }, parseId(req.params.id), req.body);
  res.json({ ok: true });
});