import { query } from '../db';

const STATUS_FILTERS = new Set([
  'submitted',
  'reviewing',
  'accepted',
  'selected',
  'not_selected',
  'revoked',
  'deleted',
]);

const SORTS = {
  newest: 'created_at desc, id desc',
  oldest: 'created_at asc, id asc',
  name: 'lower(last_name) asc, lower(first_name) asc, id desc',
  status: 'status asc, created_at desc, id desc',
  laptop: 'has_laptop desc, created_at desc, id desc',
  smartphone: 'has_smartphone desc, created_at desc, id desc',
  internet: 'has_internet_access desc, created_at desc, id desc',
};

function yesNoFilter(value) {
  if (value === 'yes') return true;
  if (value === 'no') return false;
  return null;
}

export async function listRaynovationApplications(filters = {}) {
  const status = STATUS_FILTERS.has(filters.status) ? filters.status : null;
  const trackKey = typeof filters.track === 'string' && /^[a-z0-9-]{1,80}$/.test(filters.track)
    ? filters.track
    : null;
  const sort = SORTS[filters.sort] || SORTS.newest;
  const result = await query(
    `select id, reference, first_name, last_name, email, track_label, status,
            has_laptop, has_smartphone, has_internet_access, available_for_sessions,
            has_guarantor, computer_knowledge, scholarship_decision_source, scholarship_decided_at, confirmation_sent_at,
            accepted_email_sent_at, declined_email_sent_at, revocation_email_sent_at, created_at
     from raynovation_applications
     where (($1::text is null and status <> 'deleted') or status = $1)
       and ($2::text is null or track_key = $2)
       and ($3::boolean is null or has_laptop = $3)
       and ($4::boolean is null or has_smartphone = $4)
       and ($5::boolean is null or has_internet_access = $5)
       and ($6::boolean is null or available_for_sessions = $6)
       and ($7::boolean is null or has_guarantor = $7)
       and ($8::boolean is null or computer_knowledge = $8)
     order by ${sort}
     limit 500`,
    [
      status,
      trackKey,
      yesNoFilter(filters.laptop),
      yesNoFilter(filters.smartphone),
      yesNoFilter(filters.internet),
      yesNoFilter(filters.available),
      yesNoFilter(filters.guarantor),
      yesNoFilter(filters.computer),
    ],
  );
  return result.rows;
}

export async function getRaynovationApplication(id) {
  const result = await query(
    `select id, reference, first_name, last_name, email, phone, whatsapp_phone,
            whatsapp_same_as_phone, date_of_birth, sex, has_disability, address,
            city, state, country, occupation, qualification, work_experience,
            computer_knowledge, track_key, track_label, has_laptop, has_smartphone,
            has_internet_access, available_for_sessions, has_guarantor, motivation, consent, status,
            scholarship_decision_source, scholarship_decided_at,
            (select qa.score from raynovation_students rs
             join raynovation_quiz_attempts qa on qa.student_user_id = rs.user_id
             where rs.email = lower(raynovation_applications.email)
             order by qa.submitted_at desc nulls last limit 1) as quiz_score,
            (select qa.possible_score from raynovation_students rs
             join raynovation_quiz_attempts qa on qa.student_user_id = rs.user_id
             where rs.email = lower(raynovation_applications.email)
             order by qa.submitted_at desc nulls last limit 1) as quiz_possible_score,
            confirmation_sent_at, accepted_email_sent_at, declined_email_sent_at,
            revocation_email_sent_at, created_at
     from raynovation_applications
     where id = $1`,
    [id],
  );
  return result.rows[0] || null;
}
