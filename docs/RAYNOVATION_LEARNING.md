# Raynovation learning calendar and tasks

## Phase 2

Open **Admin → Raynovation → Tasks** to create activities or generate the 30 Digital Marketing starter drafts for a six-week cohort. The generator keeps existing starter activities when run again.

Edit each draft, add a reviewed YouTube link to video activities and publish when ready. The editor supports release and due times in the cohort timezone, resource links, viewing time, a text alternative and optional grading rubrics. Use the student preview before publishing. Cancelled activities remain visible as cancelled, and drafts stay hidden from students.

Students see published activities in **Calendar** and **Tasks** once assigned to a published cohort. They can mark practice complete, add a short video reflection, or submit project work as text or a link. Late work is accepted and marked past deadline until submitted. Admins can review submissions, give feedback, record scores and return work with an optional revised deadline. Earlier submission versions remain available.

The production build applies `db/raynovation-learning-tasks.sql` automatically. For a local database with the earlier Raynovation migrations already applied, run `npm run db:raynovation-tasks` with `DATABASE_URL` configured.

## Phase 3

Open **Admin → Raynovation → Pilot**. Create a draft cohort, assign a small group of approved students, and prepare a sample week in Calendar and Tasks. Add meeting links, publish the activities and review the readiness checks.

Start the sample-week pilot to make only that week available to the assigned students. Check the calendar and tasks on desktop and phone, including rescheduled and cancelled classes, missing links, empty days, and the submission, feedback and revision journey. Save the checklist and notes as you go.

When the checks are complete, confirm **Release full schedule**. All scheduled classes need meeting links. Draft activities remain hidden. **Return to draft** pauses student access and keeps existing submissions.

Automated checks run with `npm test`. To also exercise the PostgreSQL pilot and submission workflow using temporary, rolled-back fixtures, set `RAYNOVATION_PILOT_DB_TEST=1` and run `node --test tests/raynovation-pilot.test.js` with `DATABASE_URL` configured. The test does not create student accounts or publish a cohort.

The production build applies `db/raynovation-cohort-pilots.sql`. For local development, run `npm run db:raynovation-pilots` after the earlier migrations.
