import { query } from '@/lib/db';
import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const context = await getRaynovationStudentContext();
  if (!context) return new Response(null, { status: 401, headers: { 'Cache-Control': 'no-store' } });

  const result = await query(`
    select profile_image_type, profile_image_data
    from raynovation_student_profiles where student_user_id = $1
  `, [context.student.user_id]);
  const image = result.rows[0];
  if (!image?.profile_image_type || !image?.profile_image_data) {
    return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  return new Response(new Uint8Array(image.profile_image_data), {
    headers: {
      'Content-Type': image.profile_image_type,
      'Content-Length': String(image.profile_image_data.length),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
