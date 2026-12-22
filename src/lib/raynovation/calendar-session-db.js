export async function updateCalendarSession(client, session) {
  const { id, cohortId, title, description, facilitator, startsAt, minutes, link, status } = session;
  await client.query(`
    update raynovation_calendar_sessions set title = $3, description = $4, facilitator = $5,
      previous_starts_at = case when starts_at <> $6::timestamptz then starts_at else previous_starts_at end,
      rescheduled_at = case when starts_at <> $6::timestamptz then now() else rescheduled_at end,
      starts_at = $6, duration_minutes = $7, join_url = $8, status = $9, edited = true, updated_at = now()
    where id = $1 and cohort_id = $2
  `, [id, cohortId, title, description, facilitator, startsAt, minutes, link, status]);
}
