import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/admin-auth';
import { query } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Admin sign-in required.' }, { status: 401 });
  const { quizId } = await params;
  if (!/^\d{1,18}$/.test(String(quizId || ''))) return NextResponse.json({ error: 'Quiz not found.' }, { status: 404 });
  const [quizResult, questionsResult] = await Promise.all([
    query('select title, description, duration_seconds from raynovation_quizzes where id = $1', [quizId]),
    query(
      `select question_number, subject, question_type, prompt, options, correct_answer
       from raynovation_quiz_questions where quiz_id = $1 order by question_number`,
      [quizId],
    ),
  ]);
  const quiz = quizResult.rows[0];
  if (!quiz) return NextResponse.json({ error: 'Quiz not found.' }, { status: 404 });
  const body = {
    title: quiz.title,
    description: quiz.description,
    durationMinutes: quiz.duration_seconds / 60,
    questions: questionsResult.rows.map((question) => ({
      number: question.question_number,
      subject: question.subject,
      type: question.question_type,
      prompt: question.prompt,
      options: question.options,
      answer: question.correct_answer,
    })),
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="raynovation-quiz-${quizId}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
