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
    await query(
      'update raynovation_students set last_login_at = now() where user_id = $1',
      [context.student.user_id],
    );
    return NextResponse.json({ recorded: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Raynovation student login time could not be recorded', error);
    return NextResponse.json({ error: 'Could not finish sign-in.' }, { status: 500 });
  }
}
