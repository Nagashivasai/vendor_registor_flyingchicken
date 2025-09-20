/**
 * seed-admin.js
 * Run once to create an admin user. Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in your env or edit below.
 */
import dotenv from "dotenv";
dotenv.config();
import bcrypt from "bcrypt";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function seed() {
  const email = process.env.SEED_ADMIN_EMAIL || 'admin@example.com';
  const pwd = process.env.SEED_ADMIN_PASSWORD || 'AdminPass123!';
  const hash = await bcrypt.hash(pwd, 12);
  await pool.query(`INSERT INTO admins (email, password_hash, role) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING`, [email, hash, 'superadmin']);
  console.log('seeded admin', email);
  process.exit(0);
}
seed().catch(e => { console.error(e); process.exit(1); });
