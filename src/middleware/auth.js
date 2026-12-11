import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export const JWT_OPTS = { algorithm: 'HS256', issuer: 'pgc', audience: 'pgc-admin' };

export function requireAdmin(req, res, next) {
  const token = req.cookies?.pgc_admin;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.admin = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], issuer: JWT_OPTS.issuer, audience: JWT_OPTS.audience });
    next();
  } catch {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
}