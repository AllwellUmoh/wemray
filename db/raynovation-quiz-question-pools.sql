-- Expand each quiz from a fixed 60-question set to a subject-balanced question bank.
-- Each attempt keeps its own randomized selection of 15 questions per subject.
-- Run after db/raynovation-quizzes.sql and db/raynovation-quiz-scheduling.sql.

begin;

alter table raynovation_quiz_questions
  drop constraint if exists raynovation_quiz_questions_question_number_check;

alter table raynovation_quiz_questions
  add constraint raynovation_quiz_questions_question_number_check
  check (question_number between 1 and 2000);

create table if not exists raynovation_quiz_attempt_questions (
  attempt_id text not null,
  quiz_id bigint not null,
  question_id bigint not null,
  position integer not null check (position between 1 and 60),
  primary key (attempt_id, position),
  unique (attempt_id, question_id),
  foreign key (attempt_id, quiz_id)
    references raynovation_quiz_attempts (id, quiz_id) on delete cascade,
  foreign key (question_id, quiz_id)
    references raynovation_quiz_questions (id, quiz_id) on delete cascade
);

create index if not exists raynovation_quiz_attempt_questions_question_idx
  on raynovation_quiz_attempt_questions (question_id);

-- Existing quizzes had exactly 15 questions per subject, so existing attempts
-- retain their original 60 questions and order after the migration.
with ranked as (
  select a.id as attempt_id, a.quiz_id, q.id as question_id, q.subject, q.question_number,
         row_number() over (
           partition by a.id, q.subject
           order by q.question_number
         ) as subject_rank
  from raynovation_quiz_attempts a
  join raynovation_quiz_questions q on q.quiz_id = a.quiz_id
), selected as (
  select attempt_id, quiz_id, question_id, subject, question_number
  from ranked
  where subject_rank <= 15
), positioned as (
  select attempt_id, quiz_id, question_id,
         row_number() over (partition by attempt_id order by question_number)::int as position
  from selected
)
insert into raynovation_quiz_attempt_questions (attempt_id, quiz_id, question_id, position)
select attempt_id, quiz_id, question_id, position
from positioned
on conflict (attempt_id, position) do nothing;

alter table raynovation_quiz_audit_events
  drop constraint if exists raynovation_quiz_audit_events_event_type_check;

alter table raynovation_quiz_audit_events
  add constraint raynovation_quiz_audit_events_event_type_check
  check (event_type in (
    'quiz_created', 'quiz_updated', 'question_set_replaced', 'quiz_published', 'quiz_scheduled', 'quiz_closed'
  ));

commit;
