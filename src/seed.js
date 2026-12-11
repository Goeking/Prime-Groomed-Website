import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { db } from './db.js';

const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
if (!email || !password || password.length < 12) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (min 12 chars) in .env first.');
  process.exit(1);
}

const hash = await bcrypt.hash(password, 12);
db.prepare(`
  INSERT INTO admins (email, password_hash) VALUES (?, ?)
  ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash
`).run(email.toLowerCase(), hash);

// Placeholder catalogue. Prices are examples: edit them in the admin dashboard.
if (db.prepare('SELECT COUNT(*) AS c FROM services').get().c === 0) {
  const ins = db.prepare('INSERT INTO services (name, description, duration_min, price_kobo) VALUES (?, ?, ?, ?)');
  ins.run('Classic Haircut', 'Precision cut, wash and style.', 45, 300000);
  ins.run('Beard Sculpt & Line-Up', 'Shape, define and tidy your beard and edges.', 30, 200000);
  ins.run('Hot Towel Shave', 'Traditional hot towel straight-razor shave.', 40, 250000);
  ins.run('Full Grooming Package', 'Haircut, beard sculpt and hot towel finish.', 90, 750000);
}

if (db.prepare('SELECT COUNT(*) AS c FROM products').get().c === 0) {
  const ins = db.prepare(`INSERT INTO products (name, description, category, price_kobo, stock, featured)
                          VALUES (?, ?, ?, ?, ?, ?)`);
  ins.run('Beard Oil', 'Lightweight conditioning oil for daily beard care.', 'Beard care', 350000, 40, 1);
  ins.run('Beard Balm', 'Firm-hold balm for shaping and softening.', 'Beard care', 300000, 30, 1);
  ins.run('Matte Pomade', 'Medium hold, matte finish, water-washable.', 'Styling', 280000, 50, 1);
  ins.run('Aftershave Balm', 'Soothing balm to calm skin after shaving.', 'Skin care', 260000, 25, 1);
  ins.run('Grooming Comb Set', 'Set of fine and wide-tooth combs.', 'Tools', 150000, 60, 0);
}

console.log('Seed complete.');