import Link from 'next/link';
import { ListChecks, Plus } from 'lucide-react';
import { requireAdmin } from '@/lib/admin-auth';
import { listCalendarCohorts } from '@/lib/raynovation/learning-calendar-data';
import { isCalendarId, isDateOnly } from '@/lib/raynovation/learning-calendar';
import { listAdminLearningTasks, formatTaskMoment, validLearningKind } from '@/lib/raynovation/learning-tasks-data';
import { GenerateActivitiesForm, GenerateTrackActivitiesForm } from './TaskForms';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Raynovation Tasks | Wemray Admin' };

export default async function LearningTasksPage({ searchParams }) {
  await requireAdmin();
  const search = await searchParams;
  const cohortId = isCalendarId(search?.cohort) ? search.cohort : null;
  const kind = validLearningKind(search?.kind) ? search.kind : null;
  const status = ['draft', 'published', 'cancelled'].includes(search?.status) ? search.status : null;
  const dueFrom = isDateOnly(search?.dueFrom) ? search.dueFrom : null;
  const dueTo = isDateOnly(search?.dueTo) ? search.dueTo : null;
  const reviewState = ['submitted', 'returned', 'reviewed'].includes(search?.reviewState) ? search.reviewState : null;
  const [cohorts, tasks] = await Promise.all([
    listCalendarCohorts(), listAdminLearningTasks({ cohortId, kind, status, dueFrom, dueTo, reviewState }),
  ]);
  return (
    <div className="rl-admin-page">
      <Link className="rl-back" href="/admin/raynovation">← Raynovation workspace</Link>
      <header className="rl-admin-heading">
        <span className="rl-kicker"><ListChecks size={15} aria-hidden="true" /> Learning activities</span>
        <h1>Tasks and submissions</h1>
        <p>Schedule videos, practice and projects for each cohort. Review student work and share feedback.</p>
      </header>
      {search?.generated !== undefined && /^\d+$/.test(search.generated) ? <p className="rl-success" role="status">{search.generated} draft activities created. Existing starter activities were kept.</p> : null}
      <details className="rl-panel">
        <summary>Generate weekday track activities</summary>
        <p className="rl-muted">Create editable practice, quiz and project drafts across six weeks. Existing starter activities are kept.</p>
        <GenerateTrackActivitiesForm cohorts={cohorts} selected={cohortId || ''} />
      </details>
      <details className="rl-panel">
        <summary>Generate Digital Marketing starter activities</summary>
        <p className="rl-muted">Create 30 editable drafts across six weeks. Add YouTube links and publish each activity when ready.</p>
        <GenerateActivitiesForm cohorts={cohorts} selected={cohortId || ''} />
      </details>
      <section className="rl-panel">
        <div className="rl-panel-heading">
          <div><h2>Activity library</h2><p className="rl-muted">{tasks.length} activities · {tasks.reduce((n, t) => n + t.pending_count, 0)} awaiting review</p></div>
          <Link className="rl-button" href={'/admin/raynovation/tasks/new' + (cohortId ? '?cohort=' + cohortId : '')}><Plus size={16} aria-hidden="true" /> Add activity</Link>
        </div>
        <form className="rl-task-filters" method="get">
          <label className="rl-field"><span>Cohort</span><select name="cohort" defaultValue={cohortId || ''}>
            <option value="">All cohorts</option>{cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
          <label className="rl-field"><span>Type</span><select name="kind" defaultValue={kind || ''}>
            <option value="">All types</option>{['video', 'practice', 'project', 'quiz'].map((k) => <option key={k} value={k}>{k}</option>)}
          </select></label>
          <label className="rl-field"><span>Publication</span><select name="status" defaultValue={status || ''}>
            <option value="">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="cancelled">Cancelled</option>
          </select></label>
          <label className="rl-field"><span>Due from</span><input name="dueFrom" type="date" defaultValue={dueFrom || ''} /></label>
          <label className="rl-field"><span>Due to</span><input name="dueTo" type="date" defaultValue={dueTo || ''} /></label>
          <label className="rl-field"><span>Submission status</span><select name="reviewState" defaultValue={reviewState || ''}>
            <option value="">Any status</option>{['submitted', 'returned', 'reviewed'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select></label>
          <button className="rl-outline-button" type="submit">Filter</button>
        </form>
        {tasks.length ? <div className="rl-list">{tasks.map((task) => (
          <Link className="rl-list-link" key={task.id} href={'/admin/raynovation/tasks/' + task.id}>
            <span><strong>{task.title}</strong><small>{task.cohort_name} · {task.kind} · {formatTaskMoment(task.due_at || task.release_at, task.time_zone)}</small></span>
            <span className="rl-list-meta"><span className={'rl-pill rl-' + task.status}>{task.status}</span>
              {task.pending_count ? <small>{task.pending_count} to review</small> : null}</span>
          </Link>
        ))}</div> : <p className="rl-muted">No activities match these filters. Add an activity or generate the starter set.</p>}
      </section>
    </div>
  );
}
