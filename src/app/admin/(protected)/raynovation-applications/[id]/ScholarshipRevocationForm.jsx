'use client';

import { revokeRaynovationScholarship } from '../actions';

export default function ScholarshipRevocationForm({ id, retry = false }) {
  function confirmRevocation(event) {
    if (!window.confirm('This will revoke the scholarship and send an update to the applicant. Continue?')) {
      event.preventDefault();
    }
  }

  return (
    <form action={revokeRaynovationScholarship} onSubmit={confirmRevocation}>
      <input type="hidden" name="id" value={id} />
      <button className="btn line ra-btn-revoke" type="submit">
        {retry ? 'Retry revocation email' : 'Revoke scholarship and notify'}
      </button>
    </form>
  );
}
