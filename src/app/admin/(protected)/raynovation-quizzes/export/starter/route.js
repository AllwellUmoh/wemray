import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/admin-auth';
import { RAYNOVATION_GENERAL_QUIZ } from '@/data/raynovation-general-quiz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Admin sign-in required.' }, { status: 401 });
  const body = {
    title: RAYNOVATION_GENERAL_QUIZ.title,
    description: RAYNOVATION_GENERAL_QUIZ.description,
    durationMinutes: RAYNOVATION_GENERAL_QUIZ.durationSeconds / 60,
    questions: RAYNOVATION_GENERAL_QUIZ.questions.map((question) => ({
      number: question.number,
      subject: question.subject,
      type: question.type,
      prompt: question.prompt,
      options: question.options.map(([id, label]) => ({ id, label })),
      answer: question.answer,
    })),
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="raynovation-200-question-starter.json"',
      'Cache-Control': 'no-store',
    },
  });
}
