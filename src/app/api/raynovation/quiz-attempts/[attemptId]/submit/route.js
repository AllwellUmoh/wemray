import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { isAllowedOrigin } from '@/lib/contact';
import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';
import { finalizeRaynovationQuizAttempt } from '@/lib/raynovation/quiz';
import { applyRaynovationQuizOutcome } from '@/lib/raynovation/quiz-outcome';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request, { params }) {
  if (!isAllowedOrigin(request)) return json({ error: 'Invalid request origin.' }, 403);
  const context = await getRaynovationStudentContext();
  if (!context) return json({ error: 'Sign in with your Raynovation applicant account.' }, 401);
  if (context.student.must_change_password) return json({ error: 'Change your temporary password before taking the quiz.' }, 403);

  const { attemptId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(String(attemptId || ''))) return json({ error: 'Attempt not found.' }, 404);

  const client = await pool.connect();
  try {
    await client.query('begin');
    const attempt = await finalizeRaynovationQuizAttempt(client, attemptId, context.student.user_id);
    if (!attempt) {
      await client.query('rollback');
      return json({ error: 'Attempt not found.' }, 404);
    }
    await client.query('commit');
    await applyRaynovationQuizOutcome({ attemptId: attempt.id }).catch((error) => {
      console.error('Raynovation quiz outcome could not be applied', error);
    });
    return json({
      status: attempt.status,
      submittedAt: attempt.submitted_at,
      score: attempt.score,
      possibleScore: attempt.possible_score,
    });
  } catch (error) {
    await client.query('rollback').catch(() => {});
    console.error('Raynovation quiz submission failed', error);
    return json({ error: 'Your quiz could not be submitted. Please try again.' }, 500);
  } finally {
    client.release();
  }
}
