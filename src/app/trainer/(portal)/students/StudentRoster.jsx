'use client';

import './roster.css';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Search } from 'lucide-react';

function Progress({ count, total, label }) {
  return <div className="roster-progress">
    <span>{label}</span>
    {total ? <><strong>{count} / {total}</strong>
      <progress value={count} max={total} aria-label={label} /></> : <small>None scheduled</small>}
  </div>;
}

export default function StudentRoster({ students, tracks, initialTrack }) {
  const [track, setTrack] = useState(initialTrack);
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState(false);
  const matches = students.filter(s => (!track || track === s.track_key) &&
    [s.name, s.email].some(value => value?.toLowerCase().includes(search.trim().toLowerCase())));
  const waiting = matches.filter(s => s.pending_count > 0);
  const rows = pending ? waiting : matches;
  return <section className="roster">
    <div className="roster-tools">
      <label><Search size={17} aria-hidden="true" /><input type="search" aria-label="Search by name or email"
        placeholder="Search by name or email" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <select aria-label="Filter by track" value={track} onChange={e => setTrack(e.target.value)}>
        <option value="">All assigned tracks</option>
        {tracks.map(t => <option key={t.track_key} value={t.track_key}>{t.track_label}</option>)}
      </select>
    </div>
    <div className="roster-tabs">
      <button aria-pressed={!pending} onClick={() => setPending(false)}>All students <b>{matches.length}</b></button>
      <button aria-pressed={pending} onClick={() => setPending(true)}>Needs review <b>{waiting.length}</b></button>
    </div>
    <div className="roster-grid roster-head" aria-hidden="true">
      <span>Student</span><span>Attendance</span><span>Tasks complete</span><span>Student work</span>
    </div>
    {rows.map(s => <Link className="roster-grid roster-row" key={s.user_id} href={'/trainer/students/' + encodeURIComponent(s.user_id)}>
      <div className="roster-identity">
        <span aria-hidden="true">{(s.name || s.email).trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()}</span>
        <div><strong>{s.name || s.email}</strong><small>{s.email}</small><small>{s.track_label} · {s.status}</small></div>
      </div>
      <Progress count={s.attended_count} total={s.class_count} label="Attendance" />
      <Progress count={s.completed_count} total={s.task_count} label="Tasks complete" />
      <div className="roster-action"><span className={s.pending_count ? 'needs-review' : ''}>
        {s.pending_count ? s.pending_count + ' to review' : 'View profile'}</span><ArrowUpRight size={17} aria-hidden="true" /></div>
    </Link>)}
    {!rows.length ? <p className="roster-empty" role="status">{!students.length ? 'Approved students will appear here.' :
      !matches.length ? 'No students match this search or track.' : 'No students are waiting for review.'}</p> : null}
  </section>;
}
