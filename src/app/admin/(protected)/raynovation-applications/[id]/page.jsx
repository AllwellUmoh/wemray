import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getRaynovationApplication } from '@/lib/raynovation/applications';
import { isSuperAdmin, requireAdmin } from '@/lib/admin-auth';
import { listRaynovationTracks } from '@/lib/raynovation/tracks';
import {
  acceptRaynovationApplicant,
  declineRaynovationApplicant,
  resendRaynovationApplicationEmail,
  replaceLegacyRaynovationTrack,
} from '../actions';
import ScholarshipRevocationForm from './ScholarshipRevocationForm';
import {
  HideApplicationForm,
  PermanentlyDeleteApplicationForm,
} from '../ApplicationLifecycleForm';

export const metadata = {
  title: 'Raynovation Application | Wemray Admin',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

const dateFormatter = new Intl.DateTimeFormat('en-NG', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Lagos',
});

function displayDate(value) {
  if (!value) return '—';
  return dateFormatter.format(new Date(value));
}

function displayBoolean(value) {
  return value ? 'Yes' : 'No';
}

function DetailGroup({ title, rows }) {
  return (
    <section className="ra-detail-group">
      <h2>{title}</h2>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const NOTICES = {
  'track-updated': { kind: 'success', text: 'The replacement track was saved.' },
  'track-unchanged': { kind: 'error', text: 'The track could not be changed. Check the application and selected track.' },
  'accepted-sent': { kind: 'success', text: 'Applicant accepted. The scholarship acceptance email was sent.' },
  'accepted-failed': { kind: 'error', text: 'Applicant is accepted, but the acceptance email was not sent. Retry below.' },
  'accepted-unconfigured': { kind: 'error', text: 'Applicant is accepted, but email delivery is not configured. Configure the email service, then retry below.' },
  'already-sent': { kind: 'success', text: 'This applicant is already accepted and the acceptance email was sent.' },
  sending: { kind: 'info', text: 'The acceptance email is currently being processed.' },
  'scholarship-revoked': { kind: 'error', text: 'This scholarship has been revoked and cannot be accepted again from this application.' },
  'accept-not-eligible': { kind: 'error', text: 'An application marked not selected cannot be accepted from this action.' },
  'acceptance-still-sending': { kind: 'info', text: 'Wait for the acceptance email to finish sending before revoking this scholarship.' },
  'receipt-sent': { kind: 'success', text: 'The application receipt was sent again.' },
  'receipt-failed': { kind: 'error', text: 'The application receipt could not be sent. Please retry.' },
  'receipt-unconfigured': { kind: 'error', text: 'Email delivery is not configured. Configure the email service, then retry.' },
  'declined-sent': { kind: 'success', text: 'Applicant declined. The update email was sent.' },
  'declined-failed': { kind: 'error', text: 'The application is marked not selected, but the update email was not sent. Retry below.' },
  'declined-unconfigured': { kind: 'error', text: 'The application is marked not selected, but email delivery is not configured. Configure the email service, then retry.' },
  'decline-already-sent': { kind: 'success', text: 'The applicant has already been declined and notified.' },
  'decline-sending': { kind: 'info', text: 'The decline email is currently being processed.' },
  'decline-accepted': { kind: 'error', text: 'This applicant is accepted. Change the decision before declining them.' },
  'decline-revoked': { kind: 'error', text: 'This scholarship has already been revoked. The applicant cannot be declined.' },
  'decline-failed': { kind: 'error', text: 'The application could not be declined. Please refresh and try again.' },
  'revocation-sent': { kind: 'success', text: 'The scholarship was revoked and the applicant was notified.' },
  'revocation-failed': { kind: 'error', text: 'The scholarship is marked revoked, but the applicant email was not sent. Retry below.' },
  'revocation-unconfigured': { kind: 'error', text: 'The scholarship is marked revoked, but email delivery is not configured. Configure email, then retry below.' },
  'revocation-already-sent': { kind: 'success', text: 'The scholarship is revoked and the applicant has been notified.' },
  'revocation-sending': { kind: 'info', text: 'The scholarship update email is currently being processed.' },
  'scholarship-not-active': { kind: 'error', text: 'This applicant does not have an active scholarship to revoke.' },
  missing: { kind: 'error', text: 'This application could not be found.' },
  error: { kind: 'error', text: 'The application could not be updated. Please refresh and try again.' },
};

export default async function RaynovationApplicationDetailPage({ params, searchParams }) {
  const session = await requireAdmin();
  const canPermanentlyDelete = isSuperAdmin(session);
  const { id } = await params;
  const queryParams = await searchParams;
  if (!/^\d+$/.test(id)) notFound();
  const application = await getRaynovationApplication(id);
  if (!application) notFound();
  if (application.status === 'deleted' && !canPermanentlyDelete) notFound();
  const notice = typeof queryParams?.notice === 'string' ? NOTICES[queryParams.notice] : null;
  const tracks = application.status !== 'deleted' ? await listRaynovationTracks({ includeInactive: true }) : [];
  const legacyTrack = tracks.find((track) => track.key === application.track_key && !track.is_active);

  return (
    <>
      <div className="admin-crumbs">
        <Link href="/admin/raynovation-applications">Raynovation Applications</Link> / {application.reference}
      </div>
      <div className="admin-top">
        <div>
          <h1>{application.first_name} {application.last_name}</h1>
          <p>{application.reference} · Submitted {displayDate(application.created_at)}</p>
        </div>
        <div className="ra-review-actions">
          <span className={`status status-${application.status}`}>{application.status.replaceAll('_', ' ')}</span>
          {application.scholarship_decision_source ? <span className="ra-decision-source">{application.scholarship_decision_source.replaceAll('_', ' ')}</span> : null}
          {application.status === 'deleted' ? (
            canPermanentlyDelete ? <PermanentlyDeleteApplicationForm id={application.id} /> : null
          ) : (
            <>
              <form action={resendRaynovationApplicationEmail}>
                <input type="hidden" name="id" value={application.id} />
                <button className="btn line" type="submit">Resend application receipt</button>
              </form>
              {['submitted', 'reviewing'].includes(application.status) ||
              (application.status === 'not_selected' && application.scholarship_decision_source === 'quiz_fail' &&
                application.has_laptop && application.has_smartphone && application.has_internet_access &&
                application.available_for_sessions && application.has_guarantor) ||
              (['accepted', 'selected'].includes(application.status) && !application.accepted_email_sent_at) ? (
                <form action={acceptRaynovationApplicant}>
                  <input type="hidden" name="id" value={application.id} />
                  <button className="btn pur" type="submit">
                    {application.status === 'not_selected' ? 'Award scholarship after readiness review' :
                      ['accepted', 'selected'].includes(application.status) ? 'Retry acceptance email' : 'Accept applicant and email'
                    }
                  </button>
                </form>
              ) : (
                <span className="ra-email-sent">{application.status === 'revoked' ? 'Scholarship revoked' : application.status === 'not_selected' ? 'Not selected' : 'Acceptance email sent'}</span>
              )}
              {['submitted', 'reviewing', 'not_selected'].includes(application.status) && !application.declined_email_sent_at ? (
                <form action={declineRaynovationApplicant}>
                  <input type="hidden" name="id" value={application.id} />
                  <button className="btn line ra-btn-decline" type="submit">
                    {application.status === 'not_selected' ? 'Retry decline email' : 'Decline and email applicant'}
                  </button>
                </form>
              ) : application.declined_email_sent_at ? (
                <span className="ra-email-sent">Decline email sent</span>
              ) : null}
              {application.status === 'not_selected' && application.scholarship_decision_source === 'quiz_fail' &&
              !(application.has_laptop && application.has_smartphone && application.has_internet_access &&
                application.available_for_sessions && application.has_guarantor) ? (
                <span className="ra-email-sent">Scholarship override requires Yes for laptop, smartphone, internet, session availability, and guarantor.</span>
              ) : null}
              {['accepted', 'selected', 'revoked'].includes(application.status) && !application.revocation_email_sent_at ? (
                <ScholarshipRevocationForm id={application.id} retry={application.status === 'revoked'} />
              ) : application.revocation_email_sent_at ? (
                <span className="ra-email-sent">Scholarship revocation email sent</span>
              ) : null}
              <HideApplicationForm id={application.id} />
            </>
          )}
        </div>
      </div>

      {application.status === 'deleted' ? (
        <p className="ra-notice ra-notice-info" role="status">
          This application is hidden from normal applicant lists and student dashboards. It is retained in the database until permanently deleted by the super admin.
        </p>
      ) : null}

      {notice ? <p className={`ra-notice ra-notice-${notice.kind}`} role="status">{notice.text}</p> : null}

      {legacyTrack ? <section className="ra-detail-group">
        <h2>Replace inactive track</h2>
        <p>This application uses an inactive track. Select the student’s confirmed track to connect their calendar.</p>
        <form action={replaceLegacyRaynovationTrack}>
          <input type="hidden" name="id" value={application.id} />
          <label>Active track <select name="track_key" required defaultValue="">
            <option value="">Choose a track</option>
            {tracks.filter((track) => track.is_active).map((track) => <option key={track.key} value={track.key}>{track.label}</option>)}
          </select></label>
          <button className="btn pur" type="submit">Save track</button>
        </form>
      </section> : null}

      <div className="ra-detail-grid">
        <DetailGroup
          title="Personal details"
          rows={[
            ['First name', application.first_name],
            ['Last name', application.last_name],
            ['Email', application.email],
            ['Phone', application.phone],
            ['WhatsApp', application.whatsapp_phone],
            ['Same as phone', displayBoolean(application.whatsapp_same_as_phone)],
            ['Date of birth', String(application.date_of_birth).slice(0, 10)],
            ['Sex', application.sex],
            ['Living with a disability', displayBoolean(application.has_disability)],
          ]}
        />
        <DetailGroup
          title="Address"
          rows={[
            ['Address', application.address],
            ['City', application.city],
            ['State', application.state],
            ['Country', application.country],
          ]}
        />
        <DetailGroup
          title="Education and experience"
          rows={[
            ['Current occupation', application.occupation],
            ['Highest qualification', application.qualification],
            ['Previous work experience', application.work_experience],
          ]}
        />
        <DetailGroup
          title="Training and attestation"
          rows={[
            ['Computer knowledge', displayBoolean(application.computer_knowledge)],
            ['Track', application.track_label],
            ['Working laptop', displayBoolean(application.has_laptop)],
            ['Working smartphone', displayBoolean(application.has_smartphone)],
            ['Internet access', displayBoolean(application.has_internet_access)],
            ['Available for sessions', displayBoolean(application.available_for_sessions)],
            ['Has a guarantor', displayBoolean(application.has_guarantor)],
            ['Scholarship decision source', application.scholarship_decision_source?.replaceAll('_', ' ')],
            ['Decision date', application.scholarship_decided_at ? displayDate(application.scholarship_decided_at) : '—'],
            ['Quiz score', application.quiz_score !== null && application.quiz_score !== undefined ? `${application.quiz_score}/${application.quiz_possible_score}` : 'Not taken'],
            ['Application details confirmed', displayBoolean(application.consent)],
            ['Application receipt email', application.confirmation_sent_at ? `Sent ${displayDate(application.confirmation_sent_at)}` : 'Not sent'],
            ['Acceptance email', application.accepted_email_sent_at ? `Sent ${displayDate(application.accepted_email_sent_at)}` : 'Not sent'],
            ['Decline email', application.declined_email_sent_at ? `Sent ${displayDate(application.declined_email_sent_at)}` : 'Not sent'],
            ['Revocation email', application.revocation_email_sent_at ? `Sent ${displayDate(application.revocation_email_sent_at)}` : 'Not sent'],
          ]}
        />
        <section className="ra-detail-group ra-motivation">
          <h2>Why Raynovation?</h2>
          <p>{application.motivation}</p>
        </section>
      </div>
    </>
  );
}
