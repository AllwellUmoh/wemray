import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { query } from '@/lib/db';

export function hashStudentResetToken(token) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(String(token || ''))) return null;
  return createHash('sha256').update(token).digest('hex');
}

export async function getRaynovationStudentContext() {
  const requestHeaders = await headers();
  try {
    const session = await auth.api.getSession({ headers: requestHeaders });
    const userId = session?.user?.id;
    const email = session?.user?.email?.trim().toLowerCase();
    if (!userId || !email) return null;

    const result = await query(
      `select rs.user_id, rs.email, rs.must_change_password, rs.last_login_at, rs.community_joined_at,
              u.name, p.display_name, p.certificate_name, p.phone, p.whatsapp_number, p.bio, p.learning_goal,
              p.profile_image_type is not null as has_profile_image, p.updated_at as profile_updated_at,
              a.id as application_id, a.reference, a.track_key, a.track_label,
              a.status, a.scholarship_decision_source, a.scholarship_decided_at,
              a.created_at as applied_at
       from raynovation_students rs
       join "user" u on u.id = rs.user_id
       left join raynovation_student_profiles p on p.student_user_id = rs.user_id
       join lateral (
         select id, reference, track_key, track_label, status,
                scholarship_decision_source, scholarship_decided_at, created_at
         from raynovation_applications
         where lower(email) = rs.email and status <> 'deleted'
         order by created_at desc, id desc
         limit 1
       ) a on true
       where rs.user_id = $1 and rs.email = $2
       limit 1`,
      [userId, email],
    );

    if (!result.rows[0]) return null;
    return { session, student: result.rows[0] };
  } catch (error) {
    console.error('Raynovation student session check failed', error);
    return null;
  }
}

export async function requireRaynovationStudent() {
  const context = await getRaynovationStudentContext();
  if (!context) redirect('/student/login');
  return context;
}

export async function getActiveStudentPasswordReset(token) {
  const tokenHash = hashStudentResetToken(token);
  if (!tokenHash) return null;

  const result = await query(
    `select s.email, u.name, r.expires_at
     from raynovation_student_password_resets r
     join raynovation_students s on s.user_id = r.student_user_id
     join "user" u on u.id = s.user_id
     where r.token_hash = $1 and r.used_at is null and r.expires_at > now()
     limit 1`,
    [tokenHash],
  );
  return result.rows[0] || null;
}
