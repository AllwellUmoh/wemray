'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-auth';
import { calendarTransaction, CalendarInputError } from '@/lib/raynovation/learning-calendar-data';
import { issueLearningCertificate } from '@/lib/raynovation/learning-progress';

export async function issueCertificateAction(_state, data) {
  const admin = await requireAdmin();
  try {
    const reference = await calendarTransaction((client) => issueLearningCertificate(client, {
      cohortId: String(data.get('cohort_id') || ''),
      studentId: String(data.get('student_id') || ''),
      issuedBy: admin.user.id,
      reference: 'RAY-' + randomUUID().toUpperCase(),
    }));
    revalidatePath('/admin/raynovation/progress');
    revalidatePath('/raynovation/student', 'layout');
    return { reference };
  } catch (error) {
    if (error instanceof CalendarInputError) return { error: error.message };
    console.error('Unable to issue Raynovation certificate', error);
    return { error: 'The certificate could not be issued. Please try again.' };
  }
}
