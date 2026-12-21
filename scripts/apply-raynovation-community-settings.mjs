import { readFile } from 'node:fs/promises';
import { pool } from '../src/lib/db.js';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required to apply the community settings migration.');
}

try {
  const migration = await readFile(new URL('../db/raynovation-community-settings.sql', import.meta.url), 'utf8');
  await pool.query(migration);
  console.log('Raynovation community settings migration applied.');
} finally {
  await pool.end();
}
