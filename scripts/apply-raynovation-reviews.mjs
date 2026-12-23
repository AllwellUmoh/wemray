import { readFile } from 'node:fs/promises';
import { pool } from '../src/lib/db.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
try {
  await pool.query(await readFile(new URL('../db/raynovation-manual-reviews.sql', import.meta.url), 'utf8'));
  console.log('Raynovation review and deadline settings applied.');
} finally {
  await pool.end();
}
