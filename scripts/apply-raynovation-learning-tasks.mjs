import { readFile } from 'node:fs/promises';
import { pool } from '../src/lib/db.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for the learning tasks migration.');
try {
  const sql = await readFile(new URL('../db/raynovation-learning-tasks.sql', import.meta.url), 'utf8');
  await pool.query(sql);
  console.log('Raynovation learning tasks migration applied.');
} finally {
  await pool.end();
}
