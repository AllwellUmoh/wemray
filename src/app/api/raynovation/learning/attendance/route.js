import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';
import { calendarTransaction } from '@/lib/raynovation/learning-calendar-data';
import { joinLearningClass } from '@/lib/raynovation/learning-progress';
import { CalendarInputError } from '@/lib/raynovation/learning-errors';

export async function POST(request) {
  const context = await getRaynovationStudentContext();
  if (!context || context.student.must_change_password) {
    return Response.json({ error: 'Please sign in again.' }, { status: 401 });
  }
  const data = await request.formData();
  try {
    const url = await calendarTransaction((client) => joinLearningClass(client, context.student, String(data.get('session_id') || '')));
    return Response.json({ url });
  } catch (error) {
    if (!(error instanceof CalendarInputError)) console.error('Unable to record class attendance', error);
    return Response.json({ error: error instanceof CalendarInputError ? error.message : 'Attendance could not be recorded. Please try again.' }, { status: 409 });
  }
}
