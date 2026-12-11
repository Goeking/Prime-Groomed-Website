export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Lets async route handlers forward errors to Express 4's error handler
export const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function parseId(value) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) throw new HttpError(400, 'Invalid id');
  return n;
}