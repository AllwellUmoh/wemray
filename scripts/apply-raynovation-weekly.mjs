import { readFile } from 'node:fs/promises';
import { pool } from '../src/lib/db.js';
import { upgradeWeeklyCalendars, upgradeWeeklyFridayTasks } from '../src/lib/raynovation/weekly-calendar-update.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
try {
  await pool.query(await readFile(new URL('../db/raynovation-weekly-collaboration.sql', import.meta.url), 'utf8'));
  console.log('Raynovation weekly materials prepared:', JSON.stringify(await upgradeWeeklyCalendars(pool)));
  console.log('Raynovation Friday submissions prepared:', JSON.stringify(await upgradeWeeklyFridayTasks(pool)));
} finally {
  await pool.end();
}
