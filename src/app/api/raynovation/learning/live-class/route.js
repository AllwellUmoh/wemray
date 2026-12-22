import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';
import { pool } from '@/lib/db';
import { getLiveClasses } from '@/lib/raynovation/learning-progress';

export const dynamic = 'force-dynamic';

export async function GET() {
  const context = await getRaynovationStudentContext();
  if (!context || context.student.must_change_password) return Response.json({ classes: [] }, { status: 401 });
  const classes = await getLiveClasses(pool, context.student);
  return Response.json({ classes }, { headers: { 'Cache-Control': 'no-store' } });
}
