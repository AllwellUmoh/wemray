// Apply the additive calendar migration before the production build.
if (process.env.VERCEL_ENV === 'production') {
  await import('./apply-raynovation-learning-calendar.mjs');
}
