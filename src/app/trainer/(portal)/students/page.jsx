import Link from 'next/link';
import { UsersRound } from 'lucide-react';
import { listTrainerStudents } from '@/lib/raynovation/trainer-data';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Trainer Students | Raynovation' };

export default async function TrainerStudentsPage({ searchParams }) {
  const trainer = await requireTrainer();
  const params = await searchParams;
  const selectedTrack = trainer.trackKeys.includes(params?.track) ? params.track : '';
  const allStudents = await listTrainerStudents(trainer.trackKeys);
  const students = selectedTrack ? allStudents.filter((student) => student.track_key === selectedTrack) : allStudents;
  return <main className="trainer-content rl-admin-page">
    <header className="trainer-page-header">
      <p className="trainer-kicker"><UsersRound size={15} aria-hidden="true" /> STUDENT ROSTER</p>
      <h1>Students</h1>
      <p>Scholarship-approved students across the tracks assigned to you.</p>
    </header>
    <section className="rl-panel">
      <form className="rl-task-filters" method="get">
        <label className="rl-field"><span>Track</span><select name="track" defaultValue={selectedTrack}>
          <option value="">All assigned tracks</option>{trainer.tracks.map((track) => <option key={track.track_key} value={track.track_key}>{track.track_label}</option>)}
        </select></label>
        <button className="rl-outline-button" type="submit">Filter students</button>
        <span className="rl-muted">{students.length} student{students.length === 1 ? '' : 's'}</span>
      </form>
      {students.length ? <div className="rl-table-wrap"><table className="rl-data-table">
        <thead><tr><th>Student</th><th>Track</th><th>Attendance</th><th>Tasks complete</th><th>Scholarship</th></tr></thead>
        <tbody>{students.map((student) => <tr key={student.user_id}>
          <td><Link className="trainer-student-link" href={'/trainer/students/' + encodeURIComponent(student.user_id)}><strong>{student.name || student.email}</strong><small>{student.email}</small></Link></td>
          <td>{student.track_label}</td>
          <td>{student.class_count ? `${student.attended_count} / ${student.class_count} (${student.attendance_percent}%)` : 'No classes yet'}</td>
          <td>{student.task_count ? `${student.completed_count} / ${student.task_count} (${student.task_percent}%)` : 'No tasks yet'}</td>
          <td><span className="rl-pill rl-published">{student.status === 'selected' ? 'Selected' : 'Accepted'}</span></td>
        </tr>)}</tbody>
      </table></div> : <div className="rl-empty"><h2>No students yet</h2><p>Approved students on your assigned tracks will appear here.</p><Link className="rl-outline-button" href="/trainer/calendar">Open track calendars</Link></div>}
    </section>
  </main>;
}
