import TaskTime from '@/app/raynovation/student/tasks/TaskTime';
import Link from 'next/link';
import { ClipboardCheck, Plus } from 'lucide-react';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';
import { listCalendarCohorts } from '@/lib/raynovation/learning-calendar-data';
import { listAdminLearningTasks, validLearningKind } from '@/lib/raynovation/learning-tasks-data';
import { isCalendarId, isDateOnly } from '@/lib/raynovation/learning-calendar';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Track Tasks and Reviews | Raynovation Trainer' };

export default async function TrainerTasksPage({ searchParams }) {
  const trainer = await requireTrainer();
  const params = await searchParams;
  const cohorts = await listCalendarCohorts({ trackKeys: trainer.trackKeys });
  const cohortId = isCalendarId(params?.cohort) && cohorts.some((item) => item.id === params.cohort) ? params.cohort : null;
  const track = trainer.trackKeys.includes(params?.track) ? params.track : '';
  const kind = validLearningKind(params?.kind) ? params.kind : null;
  const status = ['draft', 'published', 'cancelled'].includes(params?.status) ? params.status : null;
  const dueFrom = isDateOnly(params?.dueFrom) ? params.dueFrom : null;
  const dueTo = isDateOnly(params?.dueTo) ? params.dueTo : null;
  const reviewOnly = params?.review === 'needed';
  const [allTasks, scopedCohorts] = await Promise.all([
    listAdminLearningTasks({ cohortId, kind, status, dueFrom, dueTo, trackKeys: track ? [track] : trainer.trackKeys }),
    Promise.resolve(track ? cohorts.filter((item) => item.track_key === track) : cohorts),
  ]);
  const tasks = reviewOnly ? allTasks.filter((item) => Number(item.pending_count || 0) + Number(item.pending_completion_count || 0) > 0) : allTasks;
  return <main className="trainer-content rl-admin-page">
    <header className="trainer-page-header"><p className="trainer-kicker"><ClipboardCheck size={15} aria-hidden="true" /> LEARNING PLAN</p>
      <h1>Tasks and reviews</h1><p>Create activities for your tracks, then review student submissions and score completed tasks.</p>
    </header>
    <section className="rl-panel">
      <div className="rl-panel-heading"><div><h2>Track activities</h2><p className="rl-muted">{tasks.length} shown · {allTasks.reduce((sum, item) => sum + Number(item.pending_count || 0) + Number(item.pending_completion_count || 0), 0)} items waiting for review</p></div>
        <Link className="rl-button" href={'/trainer/tasks/new' + (cohortId ? '?cohort=' + cohortId : track ? '?track=' + track : '')}><Plus size={16} aria-hidden="true" /> Add task</Link>
      </div>
      <form className="rl-task-filters" method="get">
        <label className="rl-field"><span>Track</span><select name="track" defaultValue={track}>
          <option value="">All assigned tracks</option>{trainer.tracks.map((item) => <option key={item.track_key} value={item.track_key}>{item.track_label}</option>)}
        </select></label>
        <label className="rl-field"><span>Calendar</span><select name="cohort" defaultValue={cohortId || ''}>
          <option value="">All calendars</option>{scopedCohorts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label className="rl-field"><span>Activity type</span><select name="kind" defaultValue={kind || ''}>
          <option value="">All types</option>{['video', 'reading', 'practice', 'project', 'quiz', 'collaboration'].map((value) => <option key={value} value={value}>{value}</option>)}
        </select></label>
        <label className="rl-field"><span>Publication</span><select name="status" defaultValue={status || ''}>
          <option value="">All statuses</option>{['draft', 'published', 'cancelled'].map((value) => <option key={value} value={value}>{value}</option>)}
        </select></label>
        <label className="rl-field"><span>Review queue</span><select name="review" defaultValue={reviewOnly ? 'needed' : ''}>
          <option value="">All activities</option><option value="needed">Needs review</option>
        </select></label>
        <button className="rl-outline-button" type="submit">Filter</button>
      </form>
      {tasks.length ? <div className="rl-list">{tasks.map((task) => {
        const pending = Number(task.pending_count || 0) + Number(task.pending_completion_count || 0);
        return <Link className="rl-list-link" key={task.id} href={'/trainer/tasks/' + task.id}>
          <span><strong>{task.title}</strong><small>{task.track_key} · {task.cohort_name} · {task.kind} · Due <TaskTime value={task.due_at} /></small></span>
          <span className="rl-list-meta"><span className={'rl-pill rl-' + task.status}>{task.status}</span>{pending ? <small>{pending} to review</small> : null}</span>
        </Link>;
      })}</div> : <div className="rl-empty"><h2>{reviewOnly ? 'Review queue is clear' : 'No activities found'}</h2>
        <p>{reviewOnly ? 'New student submissions and completions will appear here.' : 'Create a calendar or add an activity to get started.'}</p>
        {!reviewOnly && scopedCohorts.length ? <Link className="rl-button" href={'/trainer/tasks/new' + (cohortId ? '?cohort=' + cohortId : '')}>Add the first task</Link> : null}
      </div>}
    </section>
  </main>;
}
