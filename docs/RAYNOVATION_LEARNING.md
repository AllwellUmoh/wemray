# Raynovation learning calendar and tasks

## Phase 2

Open **Admin → Raynovation → Tasks** to create activities or generate the 30 Digital Marketing starter drafts for a six-week cohort. The generator keeps existing starter activities when run again.

Edit each draft, add a reviewed YouTube link to video activities and publish when ready. The editor supports release and due times in the cohort timezone, resource links, viewing time, a text alternative and optional grading rubrics. Use the student preview before publishing. Cancelled activities remain visible as cancelled, and drafts stay hidden from students.

Students see published activities in **Calendar** and **Tasks** once assigned to a published cohort. They can mark practice complete, add a short video reflection, or submit project work as text or a link. Late work is accepted and marked past deadline until submitted. Admins can review submissions, give feedback, record scores and return work with an optional revised deadline. Earlier submission versions remain available.

The production build applies `db/raynovation-learning-tasks.sql` automatically. For a local database with the earlier Raynovation migrations already applied, run `npm run db:raynovation-tasks` with `DATABASE_URL` configured.

## Phase 3

Pilot a small cohort and check the calendar and submission-to-feedback flow on desktop and mobile before publishing the full programme.
