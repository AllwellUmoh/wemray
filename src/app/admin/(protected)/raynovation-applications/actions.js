'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { query } from '@/lib/db';
import { requireAdmin, requireSuperAdmin } from '@/lib/admin-auth';
import {
  sendRaynovationAcceptance,
  sendRaynovationApplicationConfirmation,
  sendRaynovationDecline,
  sendRaynovationScholarshipRevocation,
} from '@/lib/email';

function applicationDetailPath(id, notice) {
  return `/admin/raynovation-applications/${id}?notice=${encodeURIComponent(notice)}`;
}

export async function replaceLegacyRaynovationTrack(formData) {
  await requireAdmin();
  const id = String(formData.get('id') || '');
  const track = String(formData.get('track_key') || '');
  if (!/^\d+$/.test(id) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(track)) {
    redirect('/admin/raynovation-applications?notice=invalid');
  }
  const result = await query(`
    update raynovation_applications a set track_key = replacement.key, track_label = replacement.label
    from raynovation_tracks replacement
    where a.id = $1 and a.status <> 'deleted' and replacement.key = $2 and replacement.is_active
      and exists (select 1 from raynovation_tracks old where old.key = a.track_key and not old.is_active)
    returning a.id
  `, [id, track]);
  if (!result.rowCount) redirect(applicationDetailPath(id, 'track-unchanged'));
  revalidatePath('/admin/raynovation/progress');
  revalidatePath('/raynovation/student', 'layout');
  revalidatePath('/admin/raynovation-applications');
  revalidatePath('/admin/raynovation-applications/' + id);
  redirect(applicationDetailPath(id, 'track-updated'));
}

export async function resendRaynovationApplicationEmail(formData) {
  await requireAdmin();

  const id = String(formData.get('id') || '');
  if (!/^\d+$/.test(id)) redirect('/admin/raynovation-applications?notice=invalid');

  try {
    const result = await query(
      `select id, reference, first_name, last_name, email, track_label
       from raynovation_applications where id = $1 and status <> 'deleted'`,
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
      `update raynovation_applications
       set confirmation_sent_at = now()
       where id = $1 and status <> 'deleted'`,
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
       set status = 'accepted',
           scholarship_decision_source = case
             when status = 'not_selected' and scholarship_decision_source = 'quiz_fail' then 'admin_override'
             else coalesce(scholarship_decision_source, 'admin_review')
           end,
           scholarship_decided_at = now(), acceptance_email_claimed_at = now()
       where id = $1
         and (
           status in ('submitted', 'reviewing', 'accepted', 'selected')
           or (status = 'not_selected' and scholarship_decision_source = 'quiz_fail'
               and has_laptop is true and has_smartphone is true and has_internet_access is true
               and available_for_sessions is true and has_guarantor is true)
         )
         and accepted_email_sent_at is null
         and (acceptance_email_claimed_at is null
              or acceptance_email_claimed_at < now() - interval '10 minutes')
       returning id, reference, first_name, last_name, email, track_label, scholarship_decision_source`,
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
          decisionSource: row.scholarship_decision_source,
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
      : current.status === 'revoked'
        ? 'scholarship-revoked'
        : current.status === 'not_selected'
          ? 'accept-not-eligible'
          : current.accepted_email_sent_at
            ? 'already-sent'
            : 'sending';
    redirect(applicationDetailPath(id, notice));
  }

  let emailStatus = 'failed';
  try {
    const result = await sendRaynovationAcceptance({ application, decisionSource: application.decisionSource });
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
       set status = 'not_selected',
           scholarship_decision_source = case when scholarship_decision_source = 'quiz_fail'
             then scholarship_decision_source else 'admin_review' end,
           scholarship_decided_at = coalesce(scholarship_decided_at, now()), decline_email_claimed_at = now()
       where id = $1
         and status in ('submitted', 'reviewing', 'not_selected')
         and declined_email_sent_at is null
         and (decline_email_claimed_at is null
              or decline_email_claimed_at < now() - interval '10 minutes')
       returning id, reference, first_name, last_name, email, track_label,
                 has_laptop, has_smartphone, has_internet_access, available_for_sessions, has_guarantor`,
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
          readinessEligible: row.has_laptop && row.has_smartphone && row.has_internet_access &&
            row.available_for_sessions && row.has_guarantor,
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
      : current.status === 'accepted' || current.status === 'selected'
        ? 'decline-accepted'
        : current.status === 'revoked'
          ? 'decline-revoked'
          : current.declined_email_sent_at
          ? 'decline-already-sent'
          : 'decline-sending';
    redirect(applicationDetailPath(id, notice));
  }

  let emailStatus = 'failed';
  try {
    const result = await sendRaynovationDecline({ application, readinessEligible: application.readinessEligible });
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

export async function revokeRaynovationScholarship(formData) {
  await requireAdmin();

  const id = String(formData.get('id') || '');
  if (!/^\d+$/.test(id)) redirect('/admin/raynovation-applications?notice=invalid');

  let application;
  try {
    const claimed = await query(
      `update raynovation_applications
       set status = 'revoked', revocation_email_claimed_at = now()
       where id = $1
         and status in ('accepted', 'selected', 'revoked')
         and revocation_email_sent_at is null
         and (accepted_email_sent_at is not null
              or acceptance_email_claimed_at is null
              or acceptance_email_claimed_at < now() - interval '10 minutes')
         and (revocation_email_claimed_at is null
              or revocation_email_claimed_at < now() - interval '10 minutes')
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
    console.error('Unable to revoke Raynovation scholarship', error);
    redirect(applicationDetailPath(id, 'revocation-failed'));
  }

  if (!application) {
    let current;
    try {
      const result = await query(
        `select status, revocation_email_sent_at, revocation_email_claimed_at,
                (accepted_email_sent_at is null and acceptance_email_claimed_at > now() - interval '10 minutes') as acceptance_in_flight
         from raynovation_applications where id = $1`,
        [id],
      );
      current = result.rows[0] || null;
    } catch (error) {
      console.error('Unable to check Raynovation scholarship status', error);
      redirect(applicationDetailPath(id, 'revocation-failed'));
    }

    const notice = !current
      ? 'missing'
      : current.status !== 'revoked'
        ? current.acceptance_in_flight ? 'acceptance-still-sending' : 'scholarship-not-active'
        : current.revocation_email_sent_at
          ? 'revocation-already-sent'
          : 'revocation-sending';
    redirect(applicationDetailPath(id, notice));
  }

  let emailStatus = 'failed';
  try {
    const result = await sendRaynovationScholarshipRevocation({ application });
    emailStatus = result?.skipped ? 'unconfigured' : 'sent';
  } catch (error) {
    console.error('Raynovation scholarship revocation email failed', error);
  }

  try {
    if (emailStatus === 'sent') {
      await query(
        `update raynovation_applications
         set revocation_email_sent_at = now(), revocation_email_claimed_at = null
         where id = $1`,
        [id],
      );
    } else {
      await query(
        `update raynovation_applications set revocation_email_claimed_at = null
         where id = $1 and revocation_email_sent_at is null`,
        [id],
      );
    }
  } catch (error) {
    console.error('Raynovation scholarship revocation status could not be saved', error);
    emailStatus = 'failed';
  }

  revalidatePath('/admin/raynovation-applications');
  revalidatePath(`/admin/raynovation-applications/${id}`);
  revalidatePath('/raynovation/student');
  redirect(applicationDetailPath(id, `revocation-${emailStatus}`));
}

export async function hideRaynovationApplication(formData) {
  await requireAdmin();

  const id = String(formData.get('id') || '');
  if (!/^\d+$/.test(id)) redirect('/admin/raynovation-applications?notice=invalid');

  try {
    const result = await query(
      `update raynovation_applications
       set status = 'deleted'
       where id = $1 and status <> 'deleted'
       returning id`,
      [id],
    );
    if (!result.rows[0]) {
      const existing = await query('select id from raynovation_applications where id = $1', [id]);
      redirect(`/admin/raynovation-applications?notice=${existing.rows[0] ? 'already-hidden' : 'missing'}`);
    }
  } catch (error) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) throw error;
    console.error('Unable to hide Raynovation application', error);
    redirect('/admin/raynovation-applications?notice=delete-failed');
  }

  revalidatePath('/admin/raynovation-applications');
  revalidatePath(`/admin/raynovation-applications/${id}`);
  revalidatePath('/raynovation/student');
  redirect('/admin/raynovation-applications?notice=application-hidden');
}

export async function permanentlyDeleteRaynovationApplication(formData) {
  await requireSuperAdmin();

  const id = String(formData.get('id') || '');
  if (!/^\d+$/.test(id)) redirect('/admin/raynovation-applications?status=deleted&notice=invalid');

  try {
    const result = await query(
      `delete from raynovation_applications
       where id = $1 and status = 'deleted'
       returning id`,
      [id],
    );
    if (!result.rows[0]) {
      redirect(`/admin/raynovation-applications?status=deleted&notice=purge-missing`);
    }
  } catch (error) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) throw error;
    console.error('Unable to permanently delete Raynovation application', error);
    redirect('/admin/raynovation-applications?status=deleted&notice=purge-failed');
  }

  revalidatePath('/admin/raynovation-applications');
  revalidatePath(`/admin/raynovation-applications/${id}`);
  revalidatePath('/raynovation/student');
  redirect('/admin/raynovation-applications?status=deleted&notice=permanently-deleted');
}
