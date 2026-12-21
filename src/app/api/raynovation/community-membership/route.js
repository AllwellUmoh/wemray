import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';
import { isAllowedOrigin } from '@/lib/contact';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!isAllowedOrigin(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const context = await getRaynovationStudentContext();
  if (!context) {
    return NextResponse.json({ error: 'Sign in with your Raynovation student account.' }, { status: 401 });
  }

  try {
    const result = await query(
      `update raynovation_students
       set community_joined_at = coalesce(community_joined_at, now())
       where user_id = $1
       returning community_joined_at`,
      [context.student.user_id],
    );
    if (!result.rows[0]) {
      return NextResponse.json({ error: 'Student account not found.' }, { status: 404 });
    }
    return NextResponse.json({ joined: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Raynovation community confirmation failed', error);
    return NextResponse.json({ error: 'We could not save your confirmation. Please try again.' }, { status: 500 });
  }
}
