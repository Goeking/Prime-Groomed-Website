import { db } from '../db.js';
import { HttpError } from '../utils/http.js';

export const PRODUCT_COLS = {
  name: 'name', description: 'description', category: 'category', priceKobo: 'price_kobo',
  stock: 'stock', imageUrl: 'image_url', featured: 'featured', active: 'active',
};
export const SERVICE_COLS = {
  name: 'name', description: 'description', durationMin: 'duration_min',
  priceKobo: 'price_kobo', active: 'active',
};

// Column names come only from the whitelist maps above, never from user input.
export function updateRow(table, cols, id, data) {
  const keys = Object.keys(data).filter(k => cols[k] !== undefined && data[k] !== undefined);
  if (!keys.length) throw new HttpError(400, 'Nothing to update');
  const sets = keys.map(k => `${cols[k]} = ?`).join(', ');
  const values = keys.map(k => (typeof data[k] === 'boolean' ? Number(data[k]) : data[k]));
  const result = db.prepare(`UPDATE ${table} SET ${sets} WHERE id = ?`).run(...values, id);
  if (!result.changes) throw new HttpError(404, 'Record not found');
}