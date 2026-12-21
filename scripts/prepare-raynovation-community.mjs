// Apply the additive settings migration to the production database during Vercel builds.
if (process.env.VERCEL_ENV === 'production') {
  await import('./apply-raynovation-community-settings.mjs');
}
