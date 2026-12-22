import { readFile } from 'node:fs/promises';
import { pool } from '../src/lib/db.js';
import { seedTrackCalendars } from '../src/lib/raynovation/track-calendar-seed.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
try {
  await pool.query(await readFile(new URL('../db/raynovation-track-learning.sql', import.meta.url), 'utf8'));
  const result = await seedTrackCalendars(pool);
  console.log('Raynovation track calendars prepared:', JSON.stringify(result));
} finally {
  await pool.end();
}
