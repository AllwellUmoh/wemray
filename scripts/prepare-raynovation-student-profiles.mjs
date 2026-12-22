if (process.env.VERCEL_ENV === 'production') {
  await import('./apply-raynovation-student-profiles.mjs');
}
