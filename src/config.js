import 'dotenv/config';
import { z } from 'zod';

const env = z.object({
  NODE_ENV: z.enum(['development', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  BASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  PAYSTACK_SECRET_KEY: z.string().regex(/^sk_(test|live)_/, 'Invalid Paystack secret key'),
  PAYSTACK_PUBLIC_KEY: z.string().regex(/^pk_(test|live)_/, 'Invalid Paystack public key'),
}).parse(process.env);

export const config = {
  env: env.NODE_ENV,
  isProd: env.NODE_ENV === 'production',
  port: env.PORT,
  baseUrl: env.BASE_URL.replace(/\/$/, ''),
  jwtSecret: env.JWT_SECRET,
  corsOrigin: env.CORS_ORIGIN.split(',').map(s => s.trim()),
  paystack: { secret: env.PAYSTACK_SECRET_KEY, publicKey: env.PAYSTACK_PUBLIC_KEY },
  contact: {
    phone: '08146181776',
    whatsapp: '2348177051676', // wa.me format: country code, no leading 0
    email: 'pellah34@mail.com',
    x: 'pellah34',
  },
};