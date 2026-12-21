import { pool } from '@/lib/db';
import { sendRaynovationAcceptance, sendRaynovationDecline } from '@/lib/email';

function applicationForEmail(row) {
  return {
    id: row.application_id,
    reference: row.reference,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    trackLabel: row.track_label,
  };
}

function readinessEligible(application) {
  return application.has_laptop && application.has_smartphone && application.has_internet_access &&
    application.available_for_sessions && application.has_guarantor;
}

/** Apply and email a completed quiz decision once, while preserving admin decisions. */
export async function applyRaynovationQuizOutcome({ attemptId }) {
  const client = await pool.connect();
  let decision;
  try {
    await client.query('begin');
    const attemptResult = await client.query(
      `select id, student_user_id, status, score, possible_score
       from raynovation_quiz_attempts
       where id = $1
       for update`,
      [attemptId],
    );
    const attempt = attemptResult.rows[0];
    if (!attempt || !['submitted', 'expired'].includes(attempt.status)) {
      await client.query('rollback');
      return null;
    }

    const applicationResult = await client.query(
      `select a.id as application_id, a.reference, a.first_name, a.last_name, a.email,
              a.track_label, a.status, a.scholarship_decision_source,
              a.accepted_email_sent_at, a.acceptance_email_claimed_at,
              a.declined_email_sent_at, a.decline_email_claimed_at,
              a.has_laptop, a.has_smartphone, a.has_internet_access,
              a.available_for_sessions, a.has_guarantor
       from raynovation_applications a
       join raynovation_students s on s.email = lower(a.email)
       where s.user_id = $1 and a.status <> 'deleted'
       order by a.created_at desc, a.id desc
       limit 1
       for update of a`,
      [attempt.student_user_id],
    );
    let application = applicationResult.rows[0];
    if (!application || ['accepted', 'selected', 'revoked'].includes(application.status)) {
      await client.query('commit');
      return application ? {
        status: application.status,
        decisionSource: application.scholarship_decision_source,
      } : null;
    }

    const possibleScore = Number(attempt.possible_score) || 0;
    const score = Number(attempt.score) || 0;
    const passed = possibleScore > 0 && score * 2 >= possibleScore;
    if (passed && ['submitted', 'reviewing'].includes(application.status)) {
      const updated = await client.query(
        `update raynovation_applications
         set status = 'accepted', scholarship_decision_source = 'quiz_pass',
             scholarship_decided_at = now()
         where id = $1 and status in ('submitted', 'reviewing')
         returning status, scholarship_decision_source`,
        [application.application_id],
      );
      application = { ...application, ...updated.rows[0] };
    } else if (!passed && ['submitted', 'reviewing'].includes(application.status)) {
      const updated = await client.query(
        `update raynovation_applications
         set status = 'not_selected', scholarship_decision_source = 'quiz_fail',
             scholarship_decided_at = now()
         where id = $1 and status in ('submitted', 'reviewing')
         returning status, scholarship_decision_source`,
        [application.application_id],
      );
      application = { ...application, ...updated.rows[0] };
    }

    const maySendDecision = passed
      ? application.status === 'accepted' && application.scholarship_decision_source === 'quiz_pass'
      : application.status === 'not_selected' && application.scholarship_decision_source === 'quiz_fail';
    const sentAt = passed ? application.accepted_email_sent_at : application.declined_email_sent_at;
    const claimedAt = passed ? application.acceptance_email_claimed_at : application.decline_email_claimed_at;
    const claimIsStale = !claimedAt || new Date(claimedAt).getTime() < Date.now() - 10 * 60 * 1000;
    if (maySendDecision && !sentAt && claimIsStale) {
      const column = passed ? 'acceptance_email_claimed_at' : 'decline_email_claimed_at';
      await client.query(`update raynovation_applications set ${column} = now() where id = $1`, [application.application_id]);
      decision = {
        application: applicationForEmail(application),
        passed,
        score,
        possibleScore,
        readinessEligible: readinessEligible(application),
      };
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  } finally {
    client.release();
  }

  if (!decision) return null;
  const claimColumn = decision.passed ? 'acceptance_email_claimed_at' : 'decline_email_claimed_at';
  const sentColumn = decision.passed ? 'accepted_email_sent_at' : 'declined_email_sent_at';
  try {
    const delivery = decision.passed
      ? await sendRaynovationAcceptance({
          application: decision.application,
          decisionSource: 'quiz_pass',
          score: decision.score,
          possibleScore: decision.possibleScore,
        })
      : await sendRaynovationDecline({
          application: decision.application,
          score: decision.score,
          possibleScore: decision.possibleScore,
          readinessEligible: decision.readinessEligible,
        });
    if (delivery?.skipped) {
      await pool.query(`update raynovation_applications set ${claimColumn} = null where id = $1 and ${sentColumn} is null`, [decision.application.id]);
      return { status: decision.passed ? 'accepted' : 'not_selected', emailStatus: 'unconfigured' };
    }
    await pool.query(
      `update raynovation_applications
       set ${sentColumn} = now(), ${claimColumn} = null
       where id = $1 and ${sentColumn} is null`,
      [decision.application.id],
    );
    return { status: decision.passed ? 'accepted' : 'not_selected', emailStatus: 'sent' };
  } catch (error) {
    console.error('Raynovation quiz decision email failed', error);
    await pool.query(`update raynovation_applications set ${claimColumn} = null where id = $1 and ${sentColumn} is null`, [decision.application.id]).catch(() => {});
    return { status: decision.passed ? 'accepted' : 'not_selected', emailStatus: 'failed' };
  }
}
