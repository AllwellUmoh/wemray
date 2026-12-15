import Link from 'next/link';
import { query } from '@/lib/db';
import { getQuizWindowState, toLagosDateTimeInput } from '@/lib/raynovation/quiz-schedule';
import QuizShareMessage from './QuizShareMessage';
import QuizDraftForm from './QuizDraftForm';
import ConfirmPublishForm from './ConfirmPublishForm';
import QuizScheduleForm from './QuizScheduleForm';
import StopQuizForm from './StopQuizForm';
import QuizLinkField from './QuizLinkField';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Raynovation Quizzes | Wemray Admin',
  robots: { index: false, follow: false },
};

const NOTICE = {
  invalid: ['error', 'The quiz identifier is invalid.'],
  missing: ['error', 'The quiz was not found.'],
  created: ['success', 'Quiz draft created. Review it before publishing.'],
  updated: ['success', 'Draft revision saved.'],
  'import-required': ['error', 'Choose a JSON question file before saving the quiz.'],
  'import-too-large': ['error', 'The JSON question file must be smaller than 512 KB.'],
  'import-invalid': ['error', 'Check the title, slug, time limit, and JSON. It must have exactly 60 valid questions, with 15 per subject and question type.'],
  'slug-taken': ['error', 'That quiz URL slug is already in use. Choose another.'],
  'cannot-edit': ['error', 'A quiz can only be edited while it is a draft with no attempts.'],
  'save-failed': ['error', 'The quiz draft could not be saved. Please try again.'],
  closed: ['success', 'The quiz is closed. Existing attempts can finish; no new attempts can start.'],
  scheduled: ['success', 'The quiz schedule is saved. It will open and stop accepting new attempts at the selected Nigeria times.'],
  'schedule-open': ['success', 'The quiz is enabled now and will stop accepting new attempts at its scheduled end time.'],
  'schedule-invalid': ['error', 'Choose a valid opening and stopping time in Nigeria time. The stop time must be after the open time and in the future.'],
  'schedule-failed': ['error', 'The quiz schedule could not be saved. Please try again.'],
  'question-set-invalid': ['error', 'The quiz cannot be published until it has exactly 60 questions, with 15 per subject and question type.'],
  'publish-failed': ['error', 'The quiz could not be published. Please try again.'],
  'not-open': ['info', 'This quiz is not currently open.'],
  'close-failed': ['error', 'The quiz could not be closed. Please try again.'],
};

function publicQuizOrigin() {
  const raw = process.env.RAYNOVATION_SITE_URL || 'https://ranovation.wemray.com';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && process.env.NODE_ENV === 'production') return 'https://ranovation.wemray.com';
    return url.origin;
  } catch {
    return 'https://ranovation.wemray.com';
  }
}

function dateTime(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos',
  }).format(new Date(value));
}

export default async function RaynovationQuizzesAdminPage({ searchParams }) {
  const params = await searchParams;
  const notice = NOTICE[typeof params?.notice === 'string' ? params.notice : ''];
  const result = await query(
    `select q.id, q.slug, q.title, q.description, q.duration_seconds, q.status,
            q.published_at, q.closed_at, q.opens_at, q.closes_at, q.created_at, q.version,
            count(distinct questions.id)::int as question_count,
            count(distinct attempts.id)::int as attempt_count,
            count(distinct attempts.id) filter (where attempts.status = 'submitted')::int as submitted_count,
            count(distinct attempts.id) filter (where attempts.status = 'in_progress')::int as in_progress_count
     from raynovation_quizzes q
     left join raynovation_quiz_questions questions on questions.quiz_id = q.id
     left join raynovation_quiz_attempts attempts on attempts.quiz_id = q.id
     group by q.id
     order by q.created_at desc`,
  );
  const quizRows = result.rows;
  const auditResult = quizRows.length ? await query(
    `select e.id, e.quiz_id, e.quiz_version, e.event_type, e.event_data, e.created_at,
            u.name as actor_name, u.email as actor_email
     from raynovation_quiz_audit_events e
     left join "user" u on u.id = e.actor_user_id
     where e.quiz_id = any($1::bigint[])
     order by e.created_at desc limit 100`,
    [quizRows.map((quiz) => quiz.id)],
  ) : { rows: [] };
  const auditByQuiz = new Map(quizRows.map((quiz) => [quiz.id, []]));
  for (const event of auditResult.rows) {
    const events = auditByQuiz.get(event.quiz_id) || [];
    if (events.length < 5) events.push(event);
    auditByQuiz.set(event.quiz_id, events);
  }
  const publicOrigin = publicQuizOrigin();
  const details = await Promise.all(quizRows.map(async (quiz) => {
    const [counts, questions] = await Promise.all([
      query(
        `select subject, question_type, count(*)::int as count
         from raynovation_quiz_questions where quiz_id = $1
         group by subject, question_type order by subject, question_type`,
        [quiz.id],
      ),
      query(
        `select question_number, subject, question_type, prompt
         from raynovation_quiz_questions where quiz_id = $1 order by question_number`,
        [quiz.id],
      ),
    ]);
    return [quiz.id, { breakdown: counts.rows, questions: questions.rows }];
  }));
  const detailsByQuiz = new Map(details);
  const openNowCount = quizRows.filter((quiz) => getQuizWindowState(quiz) === 'open').length;
  const scheduledCount = quizRows.filter((quiz) => getQuizWindowState(quiz) === 'scheduled').length;
  const totalAttempts = quizRows.reduce((total, quiz) => total + quiz.attempt_count, 0);

  return (
    <div className="ra-quiz-page">
      <header className="ra-quiz-page-heading">
        <div>
          <p className="ra-quiz-eyebrow">Raynovation 1.0 <span aria-hidden="true">/</span> Assessments</p>
          <h1>Quiz management</h1>
          <p>Review question sets, schedule student access, and share the assessment link.</p>
        </div>
        <span className="ra-quiz-page-mark"><i aria-hidden="true">R</i><span>Wemray<br />Admin workspace</span></span>
      </header>

      {notice ? <p className={`ra-notice ra-notice-${notice[0]}`} role="status">{notice[1]}</p> : null}

      <section className="ra-quiz-summary" aria-label="Quiz overview">
        <div><span>Quiz sets</span><strong>{quizRows.length}</strong><small>Assessment library</small></div>
        <div><span>Open now</span><strong>{openNowCount}</strong><small>Accepting new attempts</small></div>
        <div><span>Scheduled</span><strong>{scheduledCount}</strong><small>Waiting to open</small></div>
        <div><span>Attempts started</span><strong>{totalAttempts}</strong><small>Across all quizzes</small></div>
      </section>

      <details className="ra-quiz-create">
        <summary>
          <span className="ra-quiz-create-icon" aria-hidden="true">+</span>
          <span className="ra-quiz-create-copy"><strong>Create a quiz draft</strong><small>Import a reviewed 60-question set to prepare a new assessment.</small></span>
          <span className="ra-quiz-create-action">Open form <span aria-hidden="true">⌄</span></span>
        </summary>
        <QuizDraftForm />
      </details>

      {quizRows.length === 0 ? (
        <section className="ra-quiz-empty-state">
          <span className="ra-quiz-eyebrow">Your assessment library</span>
          <h2>No quizzes yet</h2>
          <p>Start with a quiz draft. You can review its questions and schedule when students can begin.</p>
          <span className="ra-quiz-empty-mark" aria-hidden="true">R<span>1.0</span></span>
        </section>
      ) : quizRows.map((quiz) => {
        const quizUrl = `${publicOrigin}/quiz/${quiz.slug}`;
        const windowState = getQuizWindowState(quiz);
        const scheduleLine = quiz.opens_at && quiz.closes_at
          ? `\nOpens (Nigeria time): ${dateTime(quiz.opens_at)}\nStops (Nigeria time): ${dateTime(quiz.closes_at)}\n`
          : '';
        const announcement = `${quiz.title}\n\n${quiz.question_count} questions · ${Math.floor(quiz.duration_seconds / 60)} minutes · one attempt per student.${scheduleLine}\nSign in with your Raynovation student account before starting.\n\nStart here: ${quizUrl}`;
        const details = detailsByQuiz.get(quiz.id) || { breakdown: [], questions: [] };
        const breakdown = details.breakdown;
        return (
          <section className={`admin-card ra-quiz-admin-card ra-quiz-card-${windowState}`} key={quiz.id}>
            <div className="ra-quiz-card-heading">
              <div className="ra-quiz-card-title">
                <span className={`ra-quiz-status ra-quiz-status-${windowState}`}><i aria-hidden="true" />{windowState}</span>
                <h2>{quiz.title}</h2>
                <p>{quiz.description}</p>
              </div>
              <div className="ra-quiz-question-count"><strong>{quiz.question_count}<span>/60</span></strong><small>questions</small></div>
            </div>
            <dl className="ra-quiz-stats">
              <div><dt>Time limit</dt><dd>{Math.floor(quiz.duration_seconds / 60)} min</dd></div>
              <div><dt>Attempts started</dt><dd>{quiz.attempt_count}</dd></div>
              <div><dt>Submitted</dt><dd>{quiz.submitted_count}</dd></div>
              <div><dt>In progress</dt><dd>{quiz.in_progress_count}</dd></div>
              <div><dt>Opens · Nigeria time</dt><dd>{quiz.opens_at ? dateTime(quiz.opens_at) : 'When enabled'}</dd></div>
              <div><dt>{quiz.status === 'closed' ? 'Stopped manually' : 'Scheduled stop'}</dt><dd>{quiz.status === 'closed' && quiz.closed_at ? dateTime(quiz.closed_at) : quiz.closes_at ? dateTime(quiz.closes_at) : 'When stopped manually'}</dd></div>
            </dl>

            <details className="ra-quiz-breakdown">
              <summary><span>Question balance</span><small>Review distribution by subject and question type</small></summary>
              <div className="ra-quiz-subject-breakdown">
                <div className="ra-quiz-breakdown-group">
                  <h3>By subject</h3>
                  <div>{['computer', 'maths', 'english', 'problem_solving'].map((subject) => {
                    const count = breakdown.filter((item) => item.subject === subject).reduce((sum, item) => sum + item.count, 0);
                    const labels = { computer: 'Computer', maths: 'Maths', english: 'English', problem_solving: 'Problem solving' };
                    return <span key={subject}>{labels[subject]} <strong>{count}</strong></span>;
                  })}</div>
                </div>
                <div className="ra-quiz-breakdown-group">
                  <h3>By question type</h3>
                  <div>{['single_choice', 'true_false', 'multi_select', 'short_answer'].map((type) => {
                    const count = breakdown.filter((item) => item.question_type === type).reduce((sum, item) => sum + item.count, 0);
                    const labels = { single_choice: 'Multiple choice', true_false: 'True/false', multi_select: 'Select all', short_answer: 'Short answer' };
                    return <span key={type}>{labels[type]} <strong>{count}</strong></span>;
                  })}</div>
                </div>
              </div>
            </details>

            <details className="ra-quiz-question-preview">
              <summary><span>Preview all questions</span><small>{details.questions.length} questions in this set</small></summary>
              <ol>{details.questions.map((question) => (
                <li key={question.question_number}><span>{question.subject.replaceAll('_', ' ')} · {question.question_type.replaceAll('_', ' ')}</span>{question.prompt}</li>
              ))}</ol>
            </details>

            {quiz.status === 'draft' ? <QuizDraftForm quiz={quiz} /> : null}

            {quiz.status === 'draft' ? (
              <div className="ra-quiz-publish-panel">
                <div><span className="ra-quiz-eyebrow">Ready to go live?</span><p>Choose when students can begin and when new attempts should stop.</p></div>
                <ConfirmPublishForm quizId={quiz.id} title={quiz.title} />
              </div>
            ) : null}
            {quiz.status !== 'draft' ? (
              <div className="ra-quiz-schedule-controls">
                <div className="ra-quiz-section-heading"><span className="ra-quiz-eyebrow">Availability</span><h3>{quiz.status === 'closed' ? 'Set a new quiz window' : 'Manage quiz schedule'}</h3></div>
                <QuizScheduleForm
                  quizId={quiz.id}
                  title={quiz.title}
                  opensAt={toLagosDateTimeInput(quiz.opens_at)}
                  closesAt={toLagosDateTimeInput(quiz.closes_at)}
                />
                {quiz.status === 'published' && ['open', 'scheduled'].includes(windowState)
                  ? <StopQuizForm quizId={quiz.id} />
                  : null}
              </div>
            ) : null}

            {quiz.status !== 'draft' ? (
              <div className="ra-quiz-published-link">
                <div className="ra-quiz-section-heading"><span className="ra-quiz-eyebrow">Share with students</span><h3>Quiz link and announcement</h3></div>
                <label htmlFor={`quiz-link-${quiz.id}`}>Student quiz link</label>
                <div className="ra-quiz-link-row"><QuizLinkField id={`quiz-link-${quiz.id}`} value={quizUrl} /><Link className="btn btn-secondary" href={quizUrl} target="_blank" rel="noopener noreferrer">Open quiz</Link></div>
                <QuizShareMessage message={announcement} />
              </div>
            ) : null}

            <details className="ra-quiz-audit">
              <summary>Recent activity <span>{(auditByQuiz.get(quiz.id) || []).length} entries</span></summary>
              {(auditByQuiz.get(quiz.id) || []).length ? (
                <ul>{auditByQuiz.get(quiz.id).map((event) => (
                  <li key={event.id}>
                    <strong>{event.event_type.replaceAll('_', ' ')}</strong>
                    <span>Revision {event.quiz_version} · {event.actor_name || event.actor_email || 'Former admin'} · {dateTime(event.created_at)}</span>
                  </li>
                ))}</ul>
              ) : <p>No admin actions have been recorded yet.</p>}
            </details>
          </section>
        );
      })}
    </div>
  );
}
