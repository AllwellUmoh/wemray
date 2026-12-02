import { randomUUID } from 'node:crypto';
import nextEnv from '@next/env';
import { hashPassword } from 'better-auth/crypto';
import { Pool } from 'pg';

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const admins = [
  {
    email: 'wemraytechnology@gmail.com',
    name: 'Wemray Technology Admin',
    password: process.env.WEMRAY_ADMIN_PASSWORD,
  },
  {
    email: 'emmanuella@wemray.com',
    name: 'Emmanuella',
    password: process.env.EMMANUELLA_ADMIN_PASSWORD,
  },
];

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required to provision administrator accounts.');
}

if (admins.some(({ password }) => !password || password.length < 10 || password.length > 128)) {
  throw new Error('Supply both approved administrator passwords through the environment.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  application_name: 'wemray-admin-password-provisioning',
  max: 1,
  connectionTimeoutMillis: 10_000,
});

const client = await pool.connect();

try {
  await client.query('begin');

  for (const admin of admins) {
    const userResult = await client.query(
      'select id from "user" where lower(email) = $1 limit 1',
      [admin.email],
    );

    let userId = userResult.rows[0]?.id;
    if (userId) {
      await client.query(
        'update "user" set email = $2, "emailVerified" = true, "updatedAt" = now() where id = $1',
        [userId, admin.email],
      );
    } else {
      userId = randomUUID();
      await client.query(
        `insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
         values ($1, $2, $3, true, now(), now())`,
        [userId, admin.name, admin.email],
      );
    }

    const passwordHash = await hashPassword(admin.password);
    const accountResult = await client.query(
      `select id from "account"
       where "userId" = $1 and "providerId" = 'credential' and "accountId" = $1
       limit 1`,
      [userId],
    );

    if (accountResult.rows[0]) {
      await client.query(
        `update "account" set password = $2, "updatedAt" = now()
         where "userId" = $1 and "providerId" = 'credential' and "accountId" = $1`,
        [userId, passwordHash],
      );
    } else {
      await client.query(
        `insert into "account"
          (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
         values ($1, $2, 'credential', $2, $3, now(), now())`,
        [randomUUID(), userId, passwordHash],
      );
    }
  }

  await client.query('commit');
  console.info('Provisioned password sign-in for the two approved administrator accounts.');
} catch {
  await client.query('rollback').catch(() => {});
  console.error('Administrator provisioning failed. Check DATABASE_URL and the Better Auth schema.');
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
