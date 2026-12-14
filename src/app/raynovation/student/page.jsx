import { redirect } from 'next/navigation';
import StudentDashboardShell from './StudentDashboardShell';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { query } from '@/lib/db';
import Link from 'next/link';
import { formatLagosDateTime } from '@/lib/raynovation/quiz-schedule';

function scholarshipStatus(status) {
  if (status === 'accepted' || status === 'selected') {
    return { title: 'Scholarship confirmed', detail: 'You have been selected for a scholarship place. The Raynovation team will share your next steps.', tone: 'success' };
  }
  if (status === 'revoked') {
    return { title: 'Scholarship place withdrawn', detail: 'Your scholarship status has changed. Please check your email for an update from the Raynovation team, or contact us if you need to discuss it.', tone: 'neutral' };
  }
  if (status === 'not_selected') {
    return { title: 'No scholarship place this round', detail: 'Our team has completed its review. Please check your email for a personal update, and remember this decision does not define your potential.', tone: 'neutral' };
  }
  if (status === 'reviewing') {
    return { title: 'Under review', detail: 'Our team is carefully reviewing your application. We’ll update this page when a decision is ready.', tone: 'review' };
  }
  return { title: 'Application received', detail: 'Your application is with the Raynovation team. We’ll update this page when the review moves forward.', tone: 'review' };
}

export default async function RaynovationStudentDashboardPage() {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/raynovation/student/change-password');
  const status = scholarshipStatus(student.status);
  const firstName = student.name?.trim().split(/\s+/)[0] || 'there';
  const applied = new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' }).format(new Date(student.applied_at));
  const quizResult = await query(
    `select q.slug, q.title, q.description, q.duration_seconds, q.status as quiz_status,
            q.opens_at, q.closes_at,
            case when q.status <> 'published' then q.status
                 when q.opens_at is not null and q.opens_at > now() then 'scheduled'
                 when q.closes_at is not null and q.closes_at <= now() then 'ended'
                 else 'open' end as window_state,
            (select count(*)::int from raynovation_quiz_questions where quiz_id = q.id) as question_count,
            a.id as attempt_id, a.status as attempt_status
     from raynovation_quizzes q
     left join raynovation_quiz_attempts a
       on a.quiz_id = q.id and a.student_user_id = $1
     where q.status = 'published' or a.id is not null
     order by q.published_at desc nulls last, q.id desc
     limit 1`,
    [student.user_id],
  );
  const quiz = quizResult.rows[0] || null;
  const quizAvailable = quiz && (quiz.quiz_status === 'published' || quiz.attempt_id);

  return (
    <StudentDashboardShell student={student}>
      <main className="ryst-content">
        <div className="ryst-welcome">
          <div><p className="ryst-eyebrow">YOUR NEXT CHAPTER STARTS HERE</p><h1>Hello, {firstName}.</h1><p>Here’s where things stand with your Raynovation application.</p></div>
          <div className="ryst-welcome-mark" aria-hidden="true">R<span>1.0</span></div>
        </div>
        <section className={`ryst-status-card ryst-status-${status.tone}`} aria-label="Scholarship status">
          <div className="ryst-status-icon" aria-hidden="true">{status.tone === 'success' ? '✓' : '…'}</div>
          <div><span className="ryst-eyebrow">SCHOLARSHIP STATUS</span><h2>{status.title}</h2><p>{status.detail}</p></div>
        </section>
        <div className="ryst-info-grid">
          <section className="ryst-info-card ryst-track-card"><div className="ryst-card-heading"><span className="ryst-card-icon">↗</span><span className="ryst-eyebrow">YOUR SELECTED TRACK</span></div><h2>{student.track_label}</h2><p>This is the training track you chose on your application. Your scholarship place, if awarded, is tied to this track.</p></section>
          <section className="ryst-info-card"><div className="ryst-card-heading"><span className="ryst-card-icon ryst-card-icon-soft">▤</span><span className="ryst-eyebrow">APPLICATION DETAILS</span></div><dl className="ryst-detail-list"><div><dt>Reference</dt><dd>{student.reference}</dd></div><div><dt>Submitted</dt><dd>{applied}</dd></div><div><dt>Contact email</dt><dd>{student.email}</dd></div></dl></section>
        </div>
        {quizAvailable ? (
          <section className="ryst-quiz-dashboard-card">
            <div>
              <span className="ryst-eyebrow">RAYNOVATION ASSESSMENT</span>
              <h2>{quiz.title}</h2>
              <p>{quiz.attempt_status === 'in_progress'
                ? 'Your attempt is in progress. Continue before the timer expires.'
                : quiz.attempt_status === 'submitted' || quiz.attempt_status === 'expired'
                  ? 'Your one allowed attempt has been recorded.'
                  : quiz.window_state === 'scheduled'
                    ? `Opens ${formatLagosDateTime(quiz.opens_at)} Nigeria time.`
                    : quiz.window_state === 'ended' || quiz.window_state === 'closed'
                      ? 'This quiz is closed to new attempts.'
                      : `${quiz.question_count} questions · ${Math.ceil(quiz.duration_seconds / 60)} minutes · one attempt`}
              </p>
            </div>
            <Link className="ryst-primary-button ryst-quiz-dashboard-link" href={`/raynovation/quiz/${quiz.slug}`}>
              {quiz.attempt_status === 'in_progress' ? 'Continue quiz' : quiz.attempt_id ? 'View result' : quiz.window_state === 'open' ? 'Open quiz' : 'View quiz'}
            </Link>
          </section>
        ) : null}
        <aside className="ryst-support-note"><span aria-hidden="true">✦</span><p>We’re glad you took this step. If you have questions or need help, email <a href="mailto:hello@wemray.com">hello@wemray.com</a> and include your application reference.</p></aside>
      </main>
    </StudentDashboardShell>
  );
}
