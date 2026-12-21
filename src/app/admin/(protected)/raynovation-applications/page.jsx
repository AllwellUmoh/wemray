import Link from 'next/link';
import { redirect } from 'next/navigation';
import { listRaynovationApplications } from '@/lib/raynovation/applications';
import { listRaynovationTracks } from '@/lib/raynovation/tracks';
import { isSuperAdmin, requireAdmin } from '@/lib/admin-auth';
import {
  HideApplicationForm,
  PermanentlyDeleteApplicationForm,
} from './ApplicationLifecycleForm';

export const metadata = {
  title: 'Raynovation Applications | Wemray Admin',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

const dateFormatter = new Intl.DateTimeFormat('en-NG', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Lagos',
});

const yesNoOptions = [
  ['laptop', 'Working laptop'],
  ['smartphone', 'Working smartphone'],
  ['internet', 'Internet access'],
  ['available', 'Available for sessions'],
  ['guarantor', 'Has a guarantor'],
  ['computer', 'Computer knowledge'],
];

function formValue(params, key, fallback = '') {
  return typeof params?.[key] === 'string' ? params[key] : fallback;
}

function formatDate(value) {
  return value ? dateFormatter.format(new Date(value)) : '—';
}

function yesNo(value) {
  return value ? 'Yes' : 'No';
}

export default async function RaynovationApplicationsPage({ searchParams }) {
  const session = await requireAdmin();
  const canPermanentlyDelete = isSuperAdmin(session);
  const params = await searchParams;
  const filters = {
    status: formValue(params, 'status'),
    track: formValue(params, 'track'),
    laptop: formValue(params, 'laptop'),
    smartphone: formValue(params, 'smartphone'),
    internet: formValue(params, 'internet'),
    available: formValue(params, 'available'),
    guarantor: formValue(params, 'guarantor'),
    computer: formValue(params, 'computer'),
    sort: formValue(params, 'sort', 'newest'),
  };
  if (filters.status === 'deleted' && !canPermanentlyDelete) {
    redirect('/admin/raynovation-applications');
  }
  const [applications, tracks] = await Promise.all([
    listRaynovationApplications(filters),
    listRaynovationTracks({ includeInactive: true }),
  ]);
  const notice = formValue(params, 'notice');

  const noticeText = {
    'application-hidden': ['success', 'Application hidden. It remains in the database.'],
    'already-hidden': ['info', 'This application is already hidden.'],
    'permanently-deleted': ['success', 'The hidden application was permanently deleted.'],
    'purge-missing': ['info', 'This hidden application no longer exists.'],
    'delete-failed': ['error', 'The application could not be hidden. Please try again.'],
    'purge-failed': ['error', 'The application could not be permanently deleted. Please try again.'],
    missing: ['error', 'The application could not be found.'],
    invalid: ['error', 'The application ID is invalid.'],
  }[notice];

  return (
    <>
      <div className="admin-top">
        <div>
          <h1>Raynovation Applications</h1>
          <p>Review applications, scholarship decisions, and training readiness.</p>
        </div>
        <span className="admin-user">{applications.length} shown</span>
      </div>

      {noticeText ? <p className={`ra-notice ra-notice-${noticeText[0]}`} role="status">{noticeText[1]}</p> : null}

      {canPermanentlyDelete ? (
        <p className="ra-deleted-applications-link">
          {filters.status === 'deleted'
            ? <Link href="/admin/raynovation-applications">← Back to active applications</Link>
            : <Link href="/admin/raynovation-applications?status=deleted">View hidden applications</Link>}
        </p>
      ) : null}

      <section className="admin-card ra-filter-card">
        <div className="admin-card-head">
          <div><h2>Find applicants</h2><p>Filter by equipment, internet access, readiness, track, or review status.</p></div>
        </div>
        <form method="get" action="/admin/raynovation-applications" className="ra-filters">
          <label className="admin-field">Status
            <select name="status" defaultValue={filters.status}>
              <option value="">All statuses</option>
              <option value="submitted">Submitted</option>
              <option value="reviewing">Reviewing</option>
              <option value="accepted">Accepted</option>
              <option value="selected">Selected</option>
              <option value="not_selected">Not selected</option>
              <option value="revoked">Scholarship revoked</option>
              {canPermanentlyDelete ? <option value="deleted">Hidden</option> : null}
            </select>
          </label>
          <label className="admin-field">Training track
            <select name="track" defaultValue={filters.track}>
              <option value="">All tracks</option>
              {tracks.map((track) => <option key={track.key} value={track.key}>{track.label}</option>)}
            </select>
          </label>
          {yesNoOptions.map(([name, label]) => (
            <label className="admin-field" key={name}>{label}
              <select name={name} defaultValue={filters[name]}>
                <option value="">Any</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </label>
          ))}
          <label className="admin-field">Sort applicants
            <select name="sort" defaultValue={filters.sort}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Applicant name</option>
              <option value="status">Application status</option>
              <option value="laptop">Laptop access first</option>
              <option value="smartphone">Smartphone access first</option>
              <option value="internet">Internet access first</option>
            </select>
          </label>
          <div className="ra-filter-actions">
            <button className="admin-button admin-button-primary" type="submit">Apply filters</button>
            <Link className="admin-button admin-button-quiet" href="/admin/raynovation-applications">Clear</Link>
          </div>
        </form>
      </section>

      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>{filters.status === 'deleted' ? 'Hidden applications' : 'Applicants'}</h2>
            {filters.status === 'deleted' ? <p>These applications remain stored until a super admin permanently deletes them.</p> : null}
          </div>
        </div>
        {applications.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table ra-applicants-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Applicant</th>
                  <th>Track</th>
                  <th>Equipment &amp; access</th>
                  <th>Status</th>
                  <th>Application email</th>
                  <th>Decision email</th>
                  <th>Submitted</th>
                  <th><span className="sr-only">Application actions</span></th>
                </tr>
              </thead>
              <tbody>
                {applications.map((application) => (
                  <tr key={application.id}>
                    <td><Link className="admin-ref" href={`/admin/raynovation-applications/${application.id}`}>{application.reference}</Link></td>
                    <td>
                      <Link href={`/admin/raynovation-applications/${application.id}`}>{application.first_name} {application.last_name}</Link>
                      <small>{application.email}</small>
                    </td>
                    <td>{application.track_label}</td>
                    <td className="ra-equipment-summary">
                      <span>Laptop: {yesNo(application.has_laptop)}</span>
                      <span>Phone: {yesNo(application.has_smartphone)}</span>
                      <span>Internet: {yesNo(application.has_internet_access)}</span>
                    </td>
                    <td>
                      <span className={`status status-${application.status}`}>{application.status.replaceAll('_', ' ')}</span>
                      {application.scholarship_decision_source ? <small className="ra-decision-source">{application.scholarship_decision_source.replaceAll('_', ' ')}</small> : null}
                    </td>
                    <td>{application.confirmation_sent_at ? 'Receipt sent' : 'Receipt needs retry'}</td>
                    <td>
                      {application.status === 'accepted' || application.status === 'selected'
                        ? application.accepted_email_sent_at ? 'Acceptance sent' : 'Acceptance needs retry'
                        : application.status === 'not_selected'
                          ? application.declined_email_sent_at ? 'Decline sent' : 'Decline needs retry'
                          : application.status === 'revoked'
                            ? application.revocation_email_sent_at ? 'Revocation sent' : 'Revocation needs retry'
                            : 'Pending review'}
                    </td>
                    <td>{formatDate(application.created_at)}</td>
                    <td className="ra-application-actions">
                      <Link className="admin-ref" href={`/admin/raynovation-applications/${application.id}`}>
                        {filters.status === 'deleted' ? 'View' : 'Review'}
                      </Link>
                      {filters.status === 'deleted' ? (
                        canPermanentlyDelete ? <PermanentlyDeleteApplicationForm id={application.id} compact /> : null
                      ) : (
                        <HideApplicationForm id={application.id} compact />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="admin-empty">No applications match these filters.</p>
        )}
      </section>
    </>
  );
}
