if (process.env.VERCEL_ENV === 'production') {
  await import('./apply-raynovation-calendar-slugs.mjs');
}
