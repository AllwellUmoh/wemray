if (process.env.VERCEL_ENV === 'production') {
  await import('./apply-raynovation-weekly.mjs');
}
