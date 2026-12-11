import { z } from 'zod';

// Nigerian mobile numbers: 0 or +234 / 234, then 7/8/9, then 0/1, then 8 digits
export const phone = z.string().trim()
  .regex(/^(\+?234|0)[789][01]\d{8}$/, 'Enter a valid Nigerian phone number');

const name = z.string().trim().min(2).max(100);
const email = z.string().trim().toLowerCase().email().max(120);

const toKobo = ({ priceNaira, ...rest }) => ({
  ...rest,
  ...(priceNaira !== undefined && { priceKobo: Math.round(priceNaira * 100) }),
});

// ---------- Public ----------
export const orderSchema = z.object({
  items: z.array(z.object({
    productId: z.coerce.number().int().positive(),
    qty: z.coerce.number().int().min(1).max(20),
  })).min(1).max(20)
    .refine(a => new Set(a.map(i => i.productId)).size === a.length, 'Duplicate products in cart'),
  customer: z.object({
    name,
    email,
    phone,
    address: z.string().trim().min(5).max(300),
  }),
});

export const bookingSchema = z.object({
  serviceId: z.coerce.number().int().positive(),
  name,
  email,
  phone,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
    .refine(d => d >= new Date().toISOString().slice(0, 10), 'Pick today or a later date'),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM'),
  notes: z.string().trim().max(500).optional().default(''),
});

// ---------- Admin ----------
export const loginSchema = z.object({
  email: email,
  password: z.string().min(1).max(200),
});

const productFields = {
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).default(''),
  category: z.string().trim().min(2).max(50),
  priceNaira: z.coerce.number().positive().max(10_000_000),
  stock: z.coerce.number().int().min(0).max(100_000),
  imageUrl: z.string().trim().max(500).default('')
    .refine(v => v === '' || /^(https:\/\/|\/)/.test(v), 'Image must be an https URL or /path'),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
};
export const productCreate = z.object(productFields).transform(toKobo);
export const productUpdate = z.object(productFields).partial().transform(toKobo);

const serviceFields = {
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).default(''),
  durationMin: z.coerce.number().int().min(5).max(480),
  priceNaira: z.coerce.number().positive().max(10_000_000),
  active: z.boolean().default(true),
};
export const serviceCreate = z.object(serviceFields).transform(toKobo);
export const serviceUpdate = z.object(serviceFields).partial().transform(toKobo);

export const orderStatusSchema = z.object({
  status: z.enum(['pending', 'paid', 'review', 'fulfilled', 'cancelled', 'failed']),
});
export const bookingStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'cancelled']),
});