import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';
import { formatTaskMoment } from '@/lib/raynovation/learning-tasks-data';
import { getTrainerStudentProfile, listTrainerStudentWork } from '@/lib/raynovation/trainer-data';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Student Progress | Raynovation Trainer' };

export default async function TrainerStudentProfilePage({ params }) {
  const trainer = await requireTrainer();
  const { studentId } = await params;
  if (!studentId || studentId.length > 128) notFound();
  const student = await getTrainerStudentProfile(studentId, trainer.trackKeys);
  if (!student) notFound();
  const work = await listTrainerStudentWork(studentId, [student.track_key]);
  const completedCount = work.completions.length;
  const reviewedCount = work.completions.filter((item) => item.review_state === 'reviewed').length;
  return <main className="trainer-content rl-admin-page">
    <Link className="rl-back" href={'/trainer/students?track=' + student.track_key}>← Students on this track</Link>
    <header className="trainer-page-header"><p className="trainer-kicker">{student.track_label} · STUDENT PROFILE</p>
      <h1>{student.name || student.email}</h1><p>{student.email} · Scholarship {student.status} · {completedCount} completed activities · {reviewedCount} reviewed</p>
    </header>
    <section className="rl-panel">
      <div className="rl-panel-heading"><div><h2>Task reflections and scores</h2><p className="rl-muted">Student notes and your saved reviews, newest first.</p></div></div>
      {work.completions.length ? <div className="trainer-completion-list">{work.completions.map((item) => <article className="trainer-completion-card" key={item.task_id}>
        <header><div><h3>{item.title}</h3><p>{item.cohort_name} · Completed {formatTaskMoment(item.completed_at, item.time_zone)}</p></div>
          <span className={'rl-pill ' + (item.review_state === 'reviewed' ? 'rl-published' : '')}>{item.review_state === 'reviewed' ? `Score ${item.score} / 100` : 'Awaiting review'}</span></header>
        {item.reflection ? <div className="trainer-student-reflection"><strong>Student reflection</strong><p>{item.reflection}</p></div> : <p className="rl-muted">No reflection was added.</p>}
        {item.feedback ? <div className="trainer-student-reflection"><strong>Trainer feedback</strong><p>{item.feedback}</p></div> : null}
      </article>)}</div> : <p className="rl-muted">This student has not marked any non-quiz activities complete yet.</p>}
    </section>
    <section className="rl-panel">
      <div className="rl-panel-heading"><div><h2>Submitted work</h2><p className="rl-muted">Latest version of each submission.</p></div></div>
      {work.submissions.length ? <div className="trainer-completion-list">{work.submissions.map((item) => <article className="trainer-completion-card" key={item.id}>
        <header><div><h3>{item.title || 'Student submission'}</h3><p>{item.cohort_name} · Version {item.version} · {formatTaskMoment(item.submitted_at, item.time_zone)}</p></div>
          <span className={'rl-pill ' + (item.review_state === 'reviewed' ? 'rl-published' : '')}>{item.review_state}{item.score != null ? ` · ${item.score} / 100` : ''}</span></header>
        {item.response_text ? <div className="trainer-student-reflection"><strong>Student response</strong><p>{item.response_text}</p></div> : null}
        {item.response_url ? <a className="rl-back" href={item.response_url} target="_blank" rel="noopener noreferrer">Open submitted work ↗</a> : null}
        {item.feedback ? <div className="trainer-student-reflection"><strong>Trainer feedback</strong><p>{item.feedback}</p></div> : null}
        {item.review_state !== 'reviewed' ? <Link className="rl-button" href={'/trainer/tasks/' + item.task_id + '/submissions/' + item.id}>Review this submission</Link> : null}
      </article>)}</div> : <p className="rl-muted">No task submissions yet.</p>}
    </section>
  </main>;
}
