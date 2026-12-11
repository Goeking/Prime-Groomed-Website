import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rateLimit } from 'express-rate-limit';
import { config } from './src/config.js';
import './src/db.js';
import { publicRouter } from './src/routes/public.js';
import { orderRouter, paystackWebhook } from './src/routes/payments.js';
import { adminRouter } from './src/routes/admin.js';
import { HttpError } from './src/utils/http.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // behind Nginx/Caddy/Render/etc.

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
    },
  },
  strictTransportSecurity: config.isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
}));
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(cookieParser());
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));

// Paystack webhook needs the RAW body to verify its signature, so it is mounted before express.json()
app.post('/api/webhooks/paystack', express.raw({ type: '*/*', limit: '256kb' }), paystackWebhook);

app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(here, 'public'), { dotfiles: 'ignore', index: 'index.html' }));

app.use('/api', publicRouter);
app.use('/api/orders', orderRouter);
app.use('/api/admin', adminRouter);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Central error handler: never leak stack traces to clients
app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Payload too large' });
  console.error('[error]', err.message);
  res.status(500).json({ error: 'Something went wrong' });
});

app.listen(config.port, () => console.log(`Prime Groomed Concept running on ${config.baseUrl}`));