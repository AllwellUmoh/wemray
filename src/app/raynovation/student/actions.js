'use server';

import { randomBytes } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { redirect } from 'next/navigation';
import { ADMIN_EMAILS } from '@/lib/admin-emails';
import { pool, query } from '@/lib/db';
import { requireRaynovationStudent, hashStudentResetToken } from '@/lib/raynovation/student-auth';
import { sendRaynovationStudentPasswordReset } from '@/lib/email';

function normalizedEmail(value) {
  return String(value || '').trim().toLowerCase().slice(0, 254);
}

function validPasswordPair(password, confirmation) {
  if (password.length < 10 || password.length > 128) return 'Choose a password between 10 and 128 characters.';
  if (password !== confirmation) return 'The passwords do not match.';
  return '';
}

function siteUrl() {
  return (
    process.env.RAYNOVATION_SITE_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.BETTER_AUTH_URL ||
    'https://www.wemray.com'
  ).replace(/\/+$/, '');
}

export async function changeStudentPasswordAction(_previousState, formData) {
  const { student } = await requireRaynovationStudent();
  if (!student.must_change_password) redirect('/raynovation/student');

  const password = String(formData.get('password') || '');
  const confirmation = String(formData.get('password_confirmation') || '');
  const validationError = validPasswordPair(password, confirmation);
  if (validationError) return { error: validationError };

  let passwordHash;
  try {
    passwordHash = await hashPassword(password);
  } catch (error) {
    console.error('Raynovation student password hashing failed', error);
    return { error: 'We could not update your password. Please try again.' };
  }

  const client = await pool.connect();
  try {
    await client.query('begin');
    const credential = await client.query(
      `update "account" set password = $2, "updatedAt" = now()
       where "userId" = $1 and "providerId" = 'credential'
       returning id`,
      [student.user_id, passwordHash],
    );
    if (!credential.rows[0]) {
      await client.query('rollback');
      return { error: 'We could not find your sign-in account. Please contact the Raynovation team.' };
    }
    await client.query(
      `update raynovation_students set must_change_password = false, updated_at = now()
       where user_id = $1`,
      [student.user_id],
    );
    await client.query(
      `update raynovation_student_password_resets set used_at = now()
       where student_user_id = $1 and used_at is null`,
      [student.user_id],
    );
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => {});
    console.error('Raynovation student password change failed', error);
    return { error: 'We could not update your password. Please try again.' };
  } finally {
    client.release();
  }

  redirect('/raynovation/student');
}

export async function requestStudentPasswordResetAction(_previousState, formData) {
  const email = normalizedEmail(formData.get('email'));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || ADMIN_EMAILS.has(email)) {
    return { sent: true };
  }

  try {
    const studentResult = await query(
      `select s.user_id, s.email, u.name
       from raynovation_students s
       join "user" u on u.id = s.user_id
       where s.email = $1
       limit 1`,
      [email],
    );
    const student = studentResult.rows[0];
    if (!student) return { sent: true };

    const adminMembership = await query(
      'select 1 from admin_users where user_id = $1 or email = $2 limit 1',
      [student.user_id, email],
    );
    if (adminMembership.rows[0]) return { sent: true };

    const recentRequests = await query(
      `select count(*)::int as count
       from raynovation_student_password_resets
       where student_user_id = $1 and created_at > now() - interval '1 hour'`,
      [student.user_id],
    );
    if (recentRequests.rows[0]?.count >= 3) return { sent: true };

    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashStudentResetToken(token);
    await query(
      `insert into raynovation_student_password_resets
         (token_hash, student_user_id, created_at, expires_at, used_at)
       values ($1, $2, now(), now() + interval '1 hour', null)`,
      [tokenHash, student.user_id],
    );

    try {
      await sendRaynovationStudentPasswordReset({
        email: student.email,
        firstName: student.name?.trim().split(/\s+/)[0] || 'there',
        resetUrl: `${siteUrl()}/raynovation/student/reset-password/${token}`,
      });
    } catch (error) {
      await query(
        'update raynovation_student_password_resets set used_at = now() where token_hash = $1',
        [tokenHash],
      ).catch(() => {});
      console.error('Raynovation student password reset email failed', error);
    }
  } catch (error) {
    console.error('Raynovation student password reset request failed', error);
  }

  return { sent: true };
}

export async function resetStudentPasswordAction(_previousState, formData) {
  const token = String(formData.get('token') || '');
  const tokenHash = hashStudentResetToken(token);
  const password = String(formData.get('password') || '');
  const confirmation = String(formData.get('password_confirmation') || '');
  if (!tokenHash) return { error: 'This password reset link is invalid or has expired.' };
  const validationError = validPasswordPair(password, confirmation);
  if (validationError) return { error: validationError };

  let passwordHash;
  try {
    passwordHash = await hashPassword(password);
  } catch (error) {
    console.error('Raynovation student password hashing failed', error);
    return { error: 'We could not update your password. Please try again.' };
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('begin');
    const resetResult = await client.query(
      `select r.student_user_id, s.email
       from raynovation_student_password_resets r
       join raynovation_students s on s.user_id = r.student_user_id
       where r.token_hash = $1 and r.used_at is null and r.expires_at > now()
       for update`,
      [tokenHash],
    );
    const reset = resetResult.rows[0];
    if (!reset || ADMIN_EMAILS.has(reset.email)) {
      await client.query('rollback');
      return { error: 'This password reset link is invalid or has expired.' };
    }

    const adminMembership = await client.query(
      'select 1 from admin_users where user_id = $1 or email = $2 limit 1',
      [reset.student_user_id, reset.email],
    );
    if (adminMembership.rows[0]) {
      await client.query('rollback');
      return { error: 'This password reset link is invalid or has expired.' };
    }

    const credential = await client.query(
      `update "account" set password = $2, "updatedAt" = now()
       where "userId" = $1 and "providerId" = 'credential'
       returning id`,
      [reset.student_user_id, passwordHash],
    );
    if (!credential.rows[0]) {
      await client.query('rollback');
      return { error: 'We could not find your sign-in account. Please contact the Raynovation team.' };
    }
    await client.query(
      `update raynovation_students set must_change_password = false, updated_at = now()
       where user_id = $1`,
      [reset.student_user_id],
    );
    await client.query(
      `update raynovation_student_password_resets set used_at = now()
       where student_user_id = $1 and used_at is null`,
      [reset.student_user_id],
    );
    await client.query('delete from "session" where "userId" = $1', [reset.student_user_id]);
    await client.query('commit');
  } catch (error) {
    if (client) await client.query('rollback').catch(() => {});
    console.error('Raynovation student password reset failed', error);
    return { error: 'We could not update your password. Please try again.' };
  } finally {
    client?.release();
  }

  redirect('/raynovation/student/login?reset=1');
}
