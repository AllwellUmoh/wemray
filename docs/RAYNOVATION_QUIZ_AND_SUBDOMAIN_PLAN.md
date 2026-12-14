# Raynovation quiz, WhatsApp, and subdomain plan

**Status:** Quiz scheduling and the core student/admin build are in place; production deployment and launch inputs remain pending.
**Prepared:** 14 December 2026  
**Project reviewed:** `F:\wemray_official` (Next.js app, PostgreSQL, Better Auth, Vercel project `wemray`)

## Current build status

- The quiz schema and audit table have been applied to the configured PostgreSQL database (`wemray`), and the authored 60-question set is stored there as a **draft**.
- Student quiz access is tied to the existing signed-in Raynovation applicant account. The database enforces one attempt per student per quiz.
- Quiz start, response saving, resume, timed submission, and server-side scoring have been implemented. The student dashboard can link to the quiz after an admin publishes it.
- An admin can create/edit a draft using a validated JSON question import, download starter/current question JSON, preview prompts, publish/close the quiz, copy a WhatsApp announcement, and review the publish/close audit trail.
- An admin can schedule the opening and stopping date/time in Africa/Lagos, reschedule a published or closed quiz, or stop it immediately. The server enforces the time window on attempt creation without a background job.
- The application success screen has a configurable WhatsApp join button, visible URL, and copy control with a clipboard fallback. The program owner has not supplied the actual invite URL yet.
- Host-aware routes, canonical metadata, Better Auth trusted origin, reset links, and redirects from the legacy Raynovation paths are configured in the app.
- `ranovation.wemray.com` is assigned to the Vercel `wemray` project; public DNS resolves to Vercel and HTTPS currently responds. The deployed production bundle still needs the new host-routing code.
- The quiz remains unpublished. No attempt has been started. Production deployment, end-to-end sign-in verification, and a staff pilot remain pending. The Vercel team is on Hobby, which does not support minute-level scheduled jobs; exact background finalization at attempt expiry needs an eligible scheduler.

## 1. Goal

Build a reliable Raynovation application-to-quiz journey:

1. An applicant submits the existing Raynovation application.
2. The success screen confirms the application and offers a WhatsApp group join button plus a visible, clickable invite URL.
3. An administrator prepares and publishes a 60-question quiz stored in PostgreSQL.
4. Each eligible student gets one 20-minute attempt, with progress saved and answers scored on the server.
5. The administrator gets a shareable quiz URL and a ready-to-copy announcement for the Raynovation WhatsApp group.
6. Raynovation is reachable at `https://ranovation.wemray.com` while the existing Wemray website continues to work. This uses the exact spelling requested for the subdomain (`ranovation`, without the `y`).

## 2. Existing application foundation

- The site already has a Raynovation landing page and multi-step application form.
- The application API saves submissions to `raynovation_applications`, creates/updates student accounts, and sends confirmation and admin notification emails.
- After success, the form shows the reference, student dashboard, sign-in links, and a configurable WhatsApp invite area; the real group link is still needed.
- The quiz implementation and additive PostgreSQL schema are now in this project; the seeded quiz remains unpublished until an administrator publishes it.
- PostgreSQL migrations are kept in `db/` and the README documents their run order.
- The project is configured for Next.js on Vercel. Better Auth now trusts the Raynovation hostname, and Raynovation password-reset links use the separate configured public URL.

## 2a. Git and hosting recommendation

Keep Raynovation in the existing `F:\wemray_official` Git repository and deploy it through the existing Vercel project, `wemray`. A subdomain is a DNS and routing choice; it does not require a separate Git repository or a copy of the application. The Raynovation pages, application, student portal, and quiz can remain in the same Next.js app while `ranovation.wemray.com` is attached to that deployment and routed to the Raynovation experience.

Consider a separate repository and Vercel project only if Raynovation later needs an independent release schedule, team/permission boundary, runtime, scaling profile, or environment secrets. A separate directory inside the current repo alone does not create deployment isolation; that would require configuring a monorepo root or a separately deployed project. For now, keep one source of truth and avoid copying application/auth/database code.

## 3. Recommended product decisions

These are defaults for planning and can be adjusted before implementation:

- **Quiz length:** exactly 60 questions, 1 point each, for 60 points total.
- **Time limit:** 20 minutes from the moment the student starts. This gives 20 seconds per question on average, so prompts should be concise and avoid long reading passages.
- **One attempt:** one attempt per eligible student per quiz. A refresh or temporary disconnect resumes the existing attempt; it does not start a new clock.
- **Eligibility:** require a signed-in Raynovation student account associated with an application.
- **Question bank:** questions, answer keys, options, and quiz settings live in PostgreSQL. Never send correct answers to the browser before grading.
- **Question formats:** 15 of each format, rotated across the four subject areas:
  1. Single-answer multiple choice.
  2. True or false.
  3. Select all correct answers.
  4. Short answer (numeric for maths/logic where possible; normalized text with reviewed accepted variants where necessary).
- **Subject balance:** 15 computer knowledge, 15 mathematics, 15 English, and 15 problem-solving questions. Rotate the format counts so each subject has 15 questions and each format has 15 questions overall.
- **Scoring:** objective server-side grading. Select-all is all-or-nothing; short answers use explicit accepted variants and case/spacing/punctuation normalization. Scores appear to the student immediately after submission.
- **Question quality:** use a reviewed, stable 60-question set; do not generate or change questions dynamically during an active quiz. Mix accessible, moderate, and a smaller number of challenging questions. Review every answer and wording before publishing.
- **Quiz publishing:** admins can create a draft, review/preview it, publish it, and copy a student URL. Publishing freezes the question set for active attempts; edits create a new revision or are blocked while attempts are active.

## 4. Proposed student experience

### Application completion

After the API confirms the application was saved, retain the existing reference and dashboard/sign-in links, then add:

- A clear **Join the Raynovation WhatsApp group** button.
- The invitation URL as visible text below the button.
- A **Copy link** control with an accessible confirmation such as “Link copied.”
- A clipboard fallback for browsers where clipboard access is unavailable.
- A short note explaining that WhatsApp opens separately and joining is optional unless the program decides otherwise.

The invitation link should be a controlled setting, not hard-coded in the form. An administrator can update it when a group invite is rotated. Consider enabling WhatsApp join approval and rotating a leaked invite link.

### Quiz attempt

- Student opens the published quiz link and sees title, 60-question count, 20-minute limit, attempt rules, and a **Start quiz** action.
- The server creates the attempt and authoritative `started_at` and `expires_at` timestamps in a transaction.
- The quiz UI is mobile-first, shows remaining time and answered/unanswered progress, and allows navigation between questions.
- Save each response automatically. After a refresh or reconnect, load the same attempt and remaining time from the server.
- When the browser is open at expiry, it submits automatically. If the browser is closed, the attempt is finalized the next time the student opens or requests that attempt; every answer save and submission is checked against the server's expiry timestamp. A client timer is only a display, not the authority.
- Student submits early using a review step. The server makes submission idempotent so double-clicks or retries cannot score twice.
- Show a clear submitted/expired state and score according to the program's chosen result-release policy.

## 5. Proposed database design

Create an additive migration, for example `db/raynovation-quizzes.sql`, and document it in the README migration order.

### `raynovation_quizzes`

Stores quiz metadata: title, slug, instructions, duration seconds (default 1,200), status (`draft`, `published`, `closed`), version, publication/open/close timestamps, creator, and timestamps.

### `raynovation_quiz_questions`

Stores quiz ID, stable question ID/order, subject (`computer`, `maths`, `english`, `problem_solving`), format, prompt, options where applicable, correct answer/accepted variants, points, optional explanation, and active/version fields. Use JSONB for format-specific options/answers only where that keeps validation practical; keep identifiers, order, subject, and type as constrained columns.

### `raynovation_quiz_attempts`

Stores quiz ID, student user ID, quiz version, start/expiry/submission timestamps, state (`in_progress`, `submitted`, `expired`), score, and possible score. Add a unique constraint on `(quiz_id, student_user_id)` for one attempt and indexes for admin reporting and expiry processing.

### `raynovation_quiz_responses`

Stores attempt ID, question ID, submitted answer, correctness, points awarded, and response timestamps. Enforce one response per question per attempt. Do not return the answer key in student APIs.

### Optional announcement audit

If quiz announcements are tracked, store quiz ID, channel, destination/group reference, announcement text, sender, sent/failed state, provider message ID, and timestamps. Do not store access tokens in this table.

### Integrity and privacy

- Foreign keys tie attempts to existing students and quiz revisions.
- Validate all question formats and answer schemas on both admin save and server grading.
- Keep the answer key server-side; only send question text, public options, and the student's own saved response.
- Protect admin question and publish actions with the existing admin authorization system.
- Retain only response and application data needed for selection, assessment, and audit; decide a retention period before launch.

## 6. Phased implementation plan

### Phase 0 — Confirm requirements and operating details

**Deliverables**

- Confirm the four proposed formats and scoring policy.
- Confirm whether the 20-minute clock starts per student or at one shared scheduled time. This plan assumes a per-student clock.
- Confirm one attempt per student and whether scores appear immediately or after an admin release.
- The program owner will provide the WhatsApp group invite URL for the success screen. Keep the URL configurable so it can be replaced if the group invite is rotated.
- Confirm who owns DNS for `wemray.com` and who can manage the Vercel `wemray` project.
- Confirm whether the quiz link should be public-but-login-gated or only available from the student dashboard. This plan assumes login-gated.

**Exit condition:** no unanswered choice blocks the database schema or student journey.

### Phase 1 — Connect the Raynovation subdomain

1. In Vercel, open the existing `wemray` project and go to **Settings → Domains**.
2. Add `ranovation.wemray.com` to that project.
3. Vercel will show the exact DNS record for this project. At the authoritative DNS provider for `wemray.com`, add a `CNAME` with host/name `ranovation` and the exact target Vercel displays. Do not guess the target or use a generic Vercel hostname.
4. Leave the apex (`@`), `www`, mail (`MX`), and unrelated DNS records unchanged. If a `ranovation` record already exists, check what it points to before replacing it. Leave any separate `raynovation` record unchanged unless you explicitly want to migrate that hostname too.
5. Wait for Vercel to verify the record and provision HTTPS, then check the hostname from an external browser.
6. Choose the desired URL layout. Recommended: `ranovation.wemray.com/` is the Raynovation landing page, `/apply` is the application, `/student` is the portal, and `/quiz/<slug>` is a quiz. Add host-aware rewrites while retaining the existing `/raynovation/...` routes for the main site.
7. Update canonical metadata, generated application/quiz links, Better Auth trusted origins/base URL behavior, callbacks, and session cookie scope. Do not change the site-wide `NEXT_PUBLIC_SITE_URL` blindly because email links and SEO use it for the main website.
8. Make `ranovation.wemray.com` the public canonical URL for Raynovation. Redirect the old `www.wemray.com/raynovation` entry to the new hostname after confirming route, login, and email links work, so old bookmarks and shared links still lead applicants to the program.

**Exit condition:** both `www.wemray.com` and `ranovation.wemray.com` serve the intended pages over HTTPS, and sign-in/session behavior works on the Raynovation hostname.

### Phase 2 — Create the question set and PostgreSQL schema

**Deliverables**

- Add the quiz migration and safe indexes/constraints.
- Create a reviewed, static 60-question starter quiz: 15 per subject and 15 per format using a balanced rotation.
- Keep questions brief enough for a 20-second average and validate that each has an unambiguous answer.
- Prepare a seed/import path that can be re-run safely without duplicating questions.
- Add admin authorization rules for question-bank access.

**Exit condition:** migration and seed data can be applied to a staging database; an admin preview shows exactly 60 questions, the intended balance, and no missing/ambiguous answer keys.

### Phase 3 — Add the direct WhatsApp join link after application success

**Deliverables**

- The program owner supplies the WhatsApp group invite URL before implementation.
- Store the URL in a configurable setting (for example, `RAYNOVATION_WHATSAPP_GROUP_URL`) instead of embedding it in UI code.
- After a successful application, show a **Join the WhatsApp group** button that opens the supplied invite link, plus the invite URL as a visible, clickable link below the success message.
- Open the invite in a new tab/window with safe link attributes; keep the existing application reference and student dashboard/sign-in actions.
- If no invite URL is configured, do not show a broken button; show a clear fallback instruction instead.
- Document how to replace the URL when the group invite is rotated.

**Exit condition:** a successful application shows the supplied WhatsApp link; clicking either the button or visible URL opens the group invite on desktop and mobile.

**Implementation note:** the UI/configuration is complete, including link copy and fallback. The exit condition remains open until the program owner provides the group invite URL and it is configured in the deployment.

### Phase 4 — Build secure student quiz attempts

**Deliverables**

- Add quiz overview/start, taking, resume, review, submit, and expired screens.
- Require a signed-in Raynovation student and a published quiz.
- Start an attempt atomically with server-generated timestamps and a 20-minute expiry.
- Save responses incrementally and restore an attempt after refresh/reconnect.
- Enforce one attempt, quiz version, access window, and expiry at the server/API boundary.
- Shuffle question and option order per attempt if desired, while preserving the stored quiz and answer mapping.

**Exit condition:** a student cannot get a second attempt by refreshing, changing the client clock, or submitting twice; expired attempts cannot accept late answers.

### Phase 5 — Server grading and student results

**Deliverables**

- Grade all four formats on the server.
- Normalize numeric and text short answers using clearly specified accepted variants.
- Save score and per-question result atomically and idempotently.
- Provide the selected results policy: immediate score, or score held until admin release.
- Show score, completion state, and any permitted feedback in the student portal.

**Exit condition:** replayed or concurrent submissions cannot duplicate scores; browser payloads cannot reveal answer keys.

### Phase 6 — Admin quiz creation, publishing, and group announcement

**Deliverables**

- Admin list/create/edit/preview/close/publish controls. Editing is allowed only for drafts with no attempts; publishing locks the question set.
- Validated JSON import/export with counts by subject and format.
- Publish confirmation, shareable student URL, and a generated announcement message with quiz title, duration, deadline (if any), and URL.
- **MVP delivery:** copy the announcement and paste it into the existing WhatsApp group. This works with the group you already use and does not require the site to control a WhatsApp account.
- Log who created/edited/published/closed the quiz and the revision involved.

**WhatsApp automation decision:** Meta's current Groups API can send messages to Groups API groups, but requires an Official Business Account and groups are invite-only; Meta currently documents a maximum of 8 participants. That is not a fit for most training cohorts. Do not promise automatic posting to a large, existing WhatsApp group. Keep admin copy-and-paste as the reliable first release. Revisit official automation only if the eligible account, group model, participant limit, and costs fit the cohort. Avoid unofficial WhatsApp Web automation because it can break or put the sender account at risk.

**Exit condition:** an admin can publish a quiz, copy the correct link and message, and an intended student can open the link and start an eligible attempt.

### Phase 7 — Verification, pilot, and launch

**Verification checklist**

- Application submit still saves and sends its current confirmation; success screen presents the WhatsApp link without losing the application reference.
- Quiz has exactly 60 questions, 15 in each subject and format, 60 available points, and a 1,200-second timer.
- Test all four grading rules, answer normalization, autosave/resume, timeout, early submission, duplicate submission, and one-attempt constraint.
- Verify a student cannot access drafts, another student's attempt, admin pages, or answer keys.
- Verify mobile layout, keyboard access, screen-reader labels, timer announcements that are not excessively disruptive, and low-bandwidth save behavior.
- Verify DNS/HTTPS, host-aware routing, login, password reset, email links, canonical URLs, sitemap/robots decisions, and existing `www` pages.
- Run a small pilot with staff before sharing the quiz broadly; monitor server errors and unanswered/failed response saves.

**Exit condition:** an admin signs off on the question set, links, scoring, cohort announcement, and pilot results.

## 7. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| 60 questions in 20 minutes feels rushed | Keep prompts short, avoid long passages/calculations, pilot with representative students, and adjust duration before publishing. |
| Ambiguous short-answer marking | Prefer numeric answers where suitable; provide reviewed accepted variants and normalization; manually review ambiguous responses. |
| Browser timer manipulation | Server timestamp and expiry are authoritative; client timer is display-only. |
| Lost answers during connectivity problems | Autosave responses, show save state, retry safely, and resume the same attempt. |
| Answer key leaks | Keep grading server-side and never return correct answers before result release. |
| WhatsApp invite is forwarded or stale | Store the URL as configuration and rotate it when needed; use WhatsApp's available group controls for approval if appropriate. |
| Automated group sending is unavailable for the existing cohort | MVP uses a ready-to-copy admin announcement; official Groups API eligibility and 8-person limit are checked before automation is considered. |
| New hostname breaks login, links, or SEO | Treat host routing, auth origins, canonical URL, password reset, and email URLs as a dedicated subdomain phase. |
| DNS changes disrupt the existing site or email | Add only the `raynovation` CNAME requested by Vercel; do not alter apex, `www`, or mail records. |

## 8. Information needed when implementation begins

- WhatsApp group invite URL to use on the success screen.
- Confirmation of one attempt per student and the score-release policy.
- Confirmation that 20 minutes starts when each student clicks **Start**.
- DNS provider/registrar access for `wemray.com` and Vercel project access if the configuration needs to be done by the account owner.
- Quiz start/end schedule, if there is a fixed cohort window in addition to the 20-minute attempt timer.
- Approval of the proposed four formats and 15-question-per-subject distribution.

## 9. References

- [Vercel: add and configure a custom domain](https://vercel.com/docs/domains/working-with-domains/add-a-domain)
- [Vercel: set up a custom domain and inspect exact DNS records](https://vercel.com/docs/domains/set-up-custom-domain)
- [Meta: WhatsApp Groups API overview and limits](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups/)
- [Meta: WhatsApp Groups API setup and invite flow](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups/get-started)
- [Meta: send and receive group messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups/groups-messaging)
