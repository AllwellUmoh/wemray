# Raynovation track calendars and certificates

Approved students see the published calendar for the track on their latest application. No cohort assignment is needed. If several calendars exist for a track, the running calendar takes priority, followed by the next published calendar and then the most recently finished one.

## Track schedules

The production preparation script creates missing calendars for Web Design and Development, Graphics & Product Design, and AI Essential using the start date, timezone, class times and duration from the published six-week Digital Marketing calendar. It leaves existing track calendars in place. Classes run on Mondays and Thursdays. The starter activities use weekdays, including a quiz-only Wednesday.

Administrators can edit classes, meeting links, activities and quiz questions under **Raynovation → Calendar** and **Tasks**. Add the appropriate meeting links for each track before classes begin. Existing Digital Marketing starter activities are moved off weekends when they are unworked and upcoming. Existing student work is preserved.

Applications on inactive tracks can be reviewed from **Attendance and certificates**. An administrator can select the student’s confirmed replacement track on the application page.

## Attendance and certificates

The live-class prompt appears while a scheduled class is running and has a meeting link. The calendar and prompt use the same join action. Clicking it records attendance once for that class. This records the join click and does not independently measure time spent in the meeting.

The student certificate page shows progress. An administrator can issue a certificate after the programme ends, when the student has attended at least 90% of scheduled, non-cancelled classes and completed every published activity. Submitted projects count after review. Quizzes count after submission. Students can print an issued certificate or save it as a PDF.

## Setup and checks

The production Vercel build runs the additive migration and calendar preparation script. For a local database, provide `DATABASE_URL` and run `npm run db:raynovation-track-learning` after applying the existing Raynovation calendar, task and pilot migrations.

Run `npm test` for the unit suite. The optional PostgreSQL journey tests use transaction-scoped temporary tables and can be enabled with `RAYNOVATION_TRACK_DB_TEST=1` and `RAYNOVATION_PILOT_DB_TEST=1` when running `node --test` with the database environment loaded.
