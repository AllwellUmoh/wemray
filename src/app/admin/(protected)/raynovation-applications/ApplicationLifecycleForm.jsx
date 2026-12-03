'use client';

import {
  hideRaynovationApplication,
  permanentlyDeleteRaynovationApplication,
} from './actions';

export function HideApplicationForm({ id, compact = false }) {
  return (
    <form
      action={hideRaynovationApplication}
      onSubmit={(event) => {
        if (!window.confirm('Hide this application? It will stay in the database and can only be permanently deleted by the super admin.')) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className={compact ? 'admin-button admin-button-danger ra-delete-button' : 'admin-button admin-button-danger'} type="submit">
        Delete application
      </button>
    </form>
  );
}

export function PermanentlyDeleteApplicationForm({ id, compact = false }) {
  return (
    <form
      action={permanentlyDeleteRaynovationApplication}
      onSubmit={(event) => {
        if (!window.confirm('Permanently delete this hidden application from the database? This cannot be undone.')) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className={compact ? 'admin-button admin-button-danger ra-delete-button' : 'admin-button admin-button-danger'} type="submit">
        Permanently delete
      </button>
    </form>
  );
}
