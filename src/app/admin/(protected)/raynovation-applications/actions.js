'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { query } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-auth';
import {
  sendRaynovationAcceptance,
  sendRaynovationApplicationConfirmation,
  sendRaynovationDecline,
} from '@/lib/email';

function applicationDetailPath(id, notice) {
  return `/admin/raynovation-applications/${id}?notice=${encodeURIComponent(notice)}`;
}

export async function resendRaynovationApplicationEmail(formData) {
  await requireAdmin();

  const id = String(formData.get('id') || '');
  if (!/^\d+$/.test(id)) redirect('/admin/raynovation-applications?notice=invalid');

  try {
    const result = await query(
      `select id, reference, first_name, last_name, email, track_label
       from raynovation_applications where id = $1`,
      [id],
    );
    const row = result.rows[0];
    if (!row) redirect(applicationDetailPath(id, 'missing'));

    const delivery = await sendRaynovationApplicationConfirmation({
      application: {
        id: row.id,
        reference: row.reference,
        firstName: row.first_name,
        lastName: row.last_name,
        email: row.email,
        trackLabel: row.track_label,
      },
    });

    if (delivery?.skipped) {
      redirect(applicationDetailPath(id, 'receipt-unconfigured'));
    }

    await query(
      'update raynovation_applications set confirmation_sent_at = now() where id = $1',
      [id],
    );
  } catch (error) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) throw error;
    console.error('Raynovation application receipt email failed', error);
    redirect(applicationDetailPath(id, 'receipt-failed'));
  }

  revalidatePath('/admin/raynovation-applications');
  revalidatePath(`/admin/raynovation-applications/${id}`);
  redirect(applicationDetailPath(id, 'receipt-sent'));
}

export async function acceptRaynovationApplicant(formData) {
  await requireAdmin();

  const id = String(formData.get('id') || '');
  if (!/^\d+$/.test(id)) redirect('/admin/raynovation-applications?notice=invalid');

  let application;
  try {
    const claimed = await query(
      `update raynovation_applications
       set status = 'accepted', acceptance_email_claimed_at = now()
       where id = $1
         and accepted_email_sent_at is null
         and (acceptance_email_claimed_at is null
              or acceptance_email_claimed_at < now() - interval '10 minutes')
       returning id, reference, first_name, last_name, email, track_label`,
      [id],
    );

    const row = claimed.rows[0];
    application = row
      ? {
          id: row.id,
          reference: row.reference,
          firstName: row.first_name,
          lastName: row.last_name,
          email: row.email,
          trackLabel: row.track_label,
        }
      : null;
  } catch (error) {
    console.error('Unable to approve Raynovation applicant', error);
    redirect(applicationDetailPath(id, 'error'));
  }

  if (!application) {
    let current;
    try {
      const result = await query(
        `select status, accepted_email_sent_at, acceptance_email_claimed_at
         from raynovation_applications where id = $1`,
        [id],
      );
      current = result.rows[0] || null;
    } catch (error) {
      console.error('Unable to check Raynovation applicant status', error);
      redirect(applicationDetailPath(id, 'error'));
    }

    const notice = !current
      ? 'missing'
      : current.accepted_email_sent_at
        ? 'already-sent'
        : 'sending';
    redirect(applicationDetailPath(id, notice));
  }

  let emailStatus = 'failed';
  try {
    const result = await sendRaynovationAcceptance({ application });
    emailStatus = result?.skipped ? 'unconfigured' : 'sent';
  } catch (error) {
    console.error('Raynovation acceptance email failed', error);
  }

  try {
    if (emailStatus === 'sent') {
      await query(
        `update raynovation_applications
         set accepted_email_sent_at = now(), acceptance_email_claimed_at = null
         where id = $1`,
        [id],
      );
    } else {
      await query(
        `update raynovation_applications
         set acceptance_email_claimed_at = null
         where id = $1 and accepted_email_sent_at is null`,
        [id],
      );
    }
  } catch (error) {
    console.error('Raynovation acceptance email status could not be saved', error);
    emailStatus = 'failed';
  }

  revalidatePath('/admin/raynovation-applications');
  revalidatePath(`/admin/raynovation-applications/${id}`);
  redirect(applicationDetailPath(id, `accepted-${emailStatus}`));
}

export async function declineRaynovationApplicant(formData) {
  await requireAdmin();

  const id = String(formData.get('id') || '');
  if (!/^\d+$/.test(id)) redirect('/admin/raynovation-applications?notice=invalid');

  let application;
  try {
    const claimed = await query(
      `update raynovation_applications
       set status = 'not_selected', decline_email_claimed_at = now()
       where id = $1
         and status <> 'accepted'
         and declined_email_sent_at is null
         and (decline_email_claimed_at is null
              or decline_email_claimed_at < now() - interval '10 minutes')
       returning id, reference, first_name, last_name, email, track_label`,
      [id],
    );
    const row = claimed.rows[0];
    application = row
      ? {
          id: row.id,
          reference: row.reference,
          firstName: row.first_name,
          lastName: row.last_name,
          email: row.email,
          trackLabel: row.track_label,
        }
      : null;
  } catch (error) {
    console.error('Unable to decline Raynovation applicant', error);
    redirect(applicationDetailPath(id, 'decline-failed'));
  }

  if (!application) {
    let current;
    try {
      const result = await query(
        `select status, declined_email_sent_at, decline_email_claimed_at
         from raynovation_applications where id = $1`,
        [id],
      );
      current = result.rows[0] || null;
    } catch (error) {
      console.error('Unable to check Raynovation applicant decline status', error);
      redirect(applicationDetailPath(id, 'decline-failed'));
    }

    const notice = !current
      ? 'missing'
      : current.status === 'accepted'
        ? 'decline-accepted'
        : current.declined_email_sent_at
          ? 'decline-already-sent'
          : 'decline-sending';
    redirect(applicationDetailPath(id, notice));
  }

  let emailStatus = 'failed';
  try {
    const result = await sendRaynovationDecline({ application });
    emailStatus = result?.skipped ? 'unconfigured' : 'sent';
  } catch (error) {
    console.error('Raynovation decline email failed', error);
  }

  try {
    if (emailStatus === 'sent') {
      await query(
        `update raynovation_applications
         set declined_email_sent_at = now(), decline_email_claimed_at = null
         where id = $1`,
        [id],
      );
    } else {
      await query(
        `update raynovation_applications
         set decline_email_claimed_at = null
         where id = $1 and declined_email_sent_at is null`,
        [id],
      );
    }
  } catch (error) {
    console.error('Raynovation decline email status could not be saved', error);
    emailStatus = 'failed';
  }

  revalidatePath('/admin/raynovation-applications');
  revalidatePath(`/admin/raynovation-applications/${id}`);
  redirect(applicationDetailPath(id, `declined-${emailStatus}`));
}
