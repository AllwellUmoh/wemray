import Link from 'next/link';
import { UsersRound } from 'lucide-react';
import { requireAdmin } from '@/lib/admin-auth';
import { query } from '@/lib/db';
import { listRaynovationTracks } from '@/lib/raynovation/tracks';
import { inviteRaynovationTrainerAction, removeRaynovationTrainerAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Raynovation Trainers | Wemray Admin' };

const notices = {
  invited: ['Invitation sent. The trainer has seven days to set a password.', 'success'],
  'invalid-email': ['Enter a valid email address.', 'error'],
  'invalid-track': ['Choose an active Raynovation track.', 'error'],
  'already-active': ['That email already has active Wemray or trainer access.', 'error'],
  'invite-failed': ['We could not create the trainer invitation. Please try again.', 'error'],
  'email-failed': ['We could not deliver the invitation. Check email settings and try again.', 'error'],
  'trainer-removed': ['Trainer access was removed and active sessions were signed out.', 'success'],
  'trainer-not-found': ['That trainer could not be found.', 'error'],
  'remove-failed': ['We could not update trainer access. Please try again.', 'error'],
};

export default async function RaynovationTrainersPage({ searchParams }) {
  await requireAdmin();
  const [tracks, trainersResult, invitationsResult, params] = await Promise.all([
    listRaynovationTracks(),
    query(`
      select t.email, t.created_at, u.name,
        array_agg(jsonb_build_object('key', rt.key, 'label', rt.label) order by rt.sort_order, rt.label) as tracks
      from raynovation_trainers t
      join "user" u on u.id = t.user_id
      join raynovation_trainer_tracks tt on tt.trainer_user_id = t.user_id
      join raynovation_tracks rt on rt.key = tt.track_key
      group by t.email, t.created_at, u.name order by u.name, t.email
    `),
    query(`
      select i.email, i.expires_at, i.track_key, t.label as track_label
      from admin_invitations i left join raynovation_tracks t on t.key = i.track_key
      where i.access_type = 'trainer' and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
      order by i.created_at desc
    `),
    searchParams,
  ]);
  const notice = notices[params?.status];

  return <div className="rl-admin-page">
    <Link className="rl-back" href="/admin/raynovation">← Raynovation workspace</Link>
    <header className="rl-admin-heading">
      <span className="rl-kicker"><UsersRound size={15} aria-hidden="true" /> Track teaching team</span>
      <h1>Trainers</h1>
      <p>Invite trainers and give them access to the calendar, learning tasks, student roster and reviews for their assigned tracks.</p>
    </header>
    {notice ? <p className={'rl-' + notice[1]} role="status">{notice[0]}</p> : null}
    <section className="rl-panel">
      <h2>Invite a trainer</h2>
      <p className="rl-muted">Trainers create and manage the learning plan for the selected track. They can score completed activities and review student submissions.</p>
      {tracks.length ? <form className="rl-form" action={inviteRaynovationTrainerAction}>
        <div className="rl-field-grid">
          <label className="rl-field"><span>Email address</span><input name="email" type="email" autoComplete="email" maxLength={254} required placeholder="trainer@example.com" /></label>
          <label className="rl-field"><span>Assigned track</span><select name="track_key" defaultValue={tracks[0].key} required>
            {tracks.map((track) => <option key={track.key} value={track.key}>{track.label}</option>)}
          </select></label>
        </div>
        <div className="rl-form-actions"><button className="rl-button" type="submit">Send trainer invitation</button></div>
      </form> : <p className="rl-notice">Create an active track before inviting a trainer.</p>}
    </section>
    <section className="rl-panel">
      <h2>Active trainers</h2>
      {trainersResult.rows.length ? <div className="rl-list">{trainersResult.rows.map((trainer) => <div className="rl-list-link" key={trainer.email}>
        <span><strong>{trainer.name || trainer.email}</strong><small>{trainer.email} · {trainer.tracks.map((track) => track.label).join(', ')}</small></span>
        <form action={removeRaynovationTrainerAction}>
          <input type="hidden" name="email" value={trainer.email} />
          <button className="rl-outline-button" type="submit">Remove access</button>
        </form>
      </div>)}</div> : <p className="rl-muted">No trainers have accepted an invitation yet.</p>}
    </section>
    {invitationsResult.rows.length ? <section className="rl-panel">
      <h2>Pending invitations</h2>
      <div className="rl-list">{invitationsResult.rows.map((invitation) => <div className="rl-list-link" key={invitation.email}>
        <span><strong>{invitation.email}</strong><small>{invitation.track_label || invitation.track_key} · Expires {new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(new Date(invitation.expires_at))}</small></span>
        <span className="rl-pill">Invitation sent</span>
      </div>)}</div>
    </section> : null}
  </div>;
}
