const configuredEmails = (process.env.ADMIN_EMAILS || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

export const SUPER_ADMIN_EMAIL = 'wemraytechnology@gmail.com';

export const ADMIN_EMAILS = new Set(
  configuredEmails.length
    ? configuredEmails
    : [
        'wemraytechnology@gmail.com',
        'emmanuella@wemray.com',
    ],
);
