import { Resend } from 'resend';
import { getRaynovationSiteOrigin } from './raynovation/site-url';
import { getRaynovationCommunityUrl } from './raynovation/community';

const DEFAULT_FROM = 'Wemray Technology <no-reply@mail.wemray.com>';
const ADMIN_EMAIL = (process.env.CONTACT_NOTIFICATION_EMAIL || 'hello@wemray.com').trim();

let resendClient;

function getResend() {
  if (!process.env.RESEND_API_KEY) return null;
  if (!resendClient) resendClient = new Resend(process.env.RESEND_API_KEY);
  return resendClient;
}

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.BETTER_AUTH_URL ||
    'http://localhost:3000'
  ).replace(/\/+$/, '');
}

function raynovationSiteUrl() {
  return getRaynovationSiteOrigin().replace(/\/+$/, '');
}

export function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function sendEmail({ to, subject, html, text, replyTo }) {
  const resend = getResend();

  if (!resend) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RESEND_API_KEY is not configured');
    }
    console.info(`[email:dev] ${subject} -> ${to}`);
    console.info(text);
    return { skipped: true };
  }

  const { data, error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL || DEFAULT_FROM,
    to,
    subject,
    html,
    text,
    ...(replyTo ? { replyTo } : {}),
  });

  if (error) throw new Error(error.message || 'Resend rejected the email');
  return data;
}

async function sendRaynovationEmail({ to, subject, html, text, replyTo }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_FROM_EMAIL?.trim();
  const senderName = process.env.BREVO_FROM_NAME?.trim() || 'Wemray Technology';

  if (!apiKey || !senderEmail) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('BREVO_API_KEY and BREVO_FROM_EMAIL must be configured for Raynovation email');
    }
    console.info(`[email:dev:brevo] ${subject} -> ${to}`);
    return { skipped: true };
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: { email: senderEmail, name: senderName },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
      ...(replyTo ? { replyTo: { email: replyTo } } : {}),
    }),
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.message || `Brevo rejected the email (${response.status})`);
  }
  return result;
}

export async function sendContactConfirmation({ enquiry }) {
  const name = escapeHtml(enquiry.name);
  const reference = escapeHtml(enquiry.reference);
  const service = escapeHtml(enquiry.service);

  return sendEmail({
    to: enquiry.email,
    subject: `We received your enquiry — ${enquiry.reference}`,
    replyTo: ADMIN_EMAIL,
    text: [
      `Hi ${enquiry.name},`,
      '',
      `Thank you for contacting Wemray Technology. We received your enquiry about ${enquiry.service}.`,
      `Your reference is ${enquiry.reference}.`,
      '',
      'We will review your message and reply to this email address as soon as possible.',
      '',
      'Wemray Technology',
    ].join('\n'),
    html: `
      <div style="background:#f7f6fd;padding:32px 16px;font-family:Raleway,Arial,sans-serif;color:#0a0a3a">
        <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e3def7;border-radius:18px;padding:32px">
          <p style="margin:0 0 8px;color:#5125d2;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase">Wemray Technology</p>
          <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;color:#000066">We received your enquiry.</h1>
          <p style="margin:0 0 16px;line-height:1.6;color:#656590">Hi ${name},</p>
          <p style="margin:0 0 16px;line-height:1.6;color:#656590">Thank you for contacting Wemray Technology. We received your enquiry about <strong>${service}</strong>.</p>
          <p style="margin:0 0 24px;line-height:1.6;color:#656590">Your reference is <strong>${reference}</strong>.</p>
          <p style="margin:0;line-height:1.6;color:#656590">We will review your message and reply to this email address as soon as possible.</p>
          <hr style="border:0;border-top:1px solid #e3def7;margin:24px 0" />
          <p style="margin:0;font-size:12px;color:#8a8aae">Wemray Technology · Port Harcourt, Nigeria</p>
        </div>
      </div>
    `,
  });
}

export async function sendContactNotification({ enquiry }) {
  const adminLink = `${siteUrl()}/admin/enquiries/${enquiry.id}`;
  const rows = [
    ['Reference', enquiry.reference],
    ['Name', enquiry.name],
    ['Email', enquiry.email],
    ['Organisation', enquiry.organisation || '—'],
    ['Budget', enquiry.budget || '—'],
    ['Service', enquiry.service],
    ['Intent', enquiry.intent],
    ['Details', enquiry.details || '—'],
  ];

  const text = rows.map(([label, value]) => `${label}: ${value}`).join('\n');
  const htmlRows = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e3def7;color:#656590;font-size:13px;vertical-align:top">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e3def7;color:#0a0a3a;font-size:14px;vertical-align:top">${escapeHtml(value).replaceAll('\n', '<br />')}</td>
        </tr>`,
    )
    .join('');

  return sendEmail({
    to: ADMIN_EMAIL,
    subject: `New enquiry: ${enquiry.service} — ${enquiry.name}`,
    replyTo: enquiry.email,
    text: [
      'New enquiry received from the Wemray website.',
      '',
      text,
      '',
      `Open in admin: ${adminLink}`,
    ].join('\n'),
    html: `
      <div style="background:#f7f6fd;padding:32px 16px;font-family:Raleway,Arial,sans-serif;color:#0a0a3a">
        <div style="max-width:640px;margin:0 auto;background:#fff;border:1px solid #e3def7;border-radius:18px;padding:32px">
          <p style="margin:0 0 8px;color:#5125d2;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase">New Website Enquiry</p>
          <h1 style="margin:0 0 20px;font-size:26px;line-height:1.2;color:#000066">${escapeHtml(enquiry.name)}</h1>
          <table style="width:100%;border-collapse:collapse;margin:0 0 24px">${htmlRows}</table>
          <p style="margin:0 0 8px"><a href="${escapeHtml(adminLink)}" style="display:inline-block;background:#5125d2;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700">Open in admin</a></p>
          <p style="margin:16px 0 0;font-size:12px;color:#8a8aae">Reply directly to this email to respond to the enquirer.</p>
        </div>
      </div>
    `,
  });
}


/* ================================================================== *
 * Ray Academy enrolment emails
 * ================================================================== */

/** Naira amounts. The currency mark is an entity so encoding never bites. */
function naira(kobo) {
  const value = Math.round((Number(kobo) || 0) / 100).toLocaleString('en-NG');
  return `&#8358;${value}`;
}

function plainNaira(kobo) {
  const value = Math.round((Number(kobo) || 0) / 100).toLocaleString('en-NG');
  return `NGN ${value}`;
}

function emailShell(eyebrow, heading, bodyHtml) {
  return `
    <div style="background:#f7f6fd;padding:32px 16px;font-family:Raleway,Arial,sans-serif;color:#0a0a3a">
      <div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #e3def7;border-radius:18px;padding:32px">
        <p style="margin:0 0 8px;color:#5125d2;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase">${escapeHtml(eyebrow)}</p>
        <h1 style="margin:0 0 20px;font-size:26px;line-height:1.2;color:#000066">${heading}</h1>
        ${bodyHtml}
        <hr style="border:0;border-top:1px solid #e3def7;margin:24px 0" />
        <p style="margin:0;font-size:12px;color:#8a8aae">Wemray Technology &middot; Ray Academy &middot; Port Harcourt, Nigeria</p>
      </div>
    </div>
  `;
}

function summaryTable(rows) {
  const html = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:8px 0;color:#656590;font-size:13px;vertical-align:top">${escapeHtml(label)}</td>
          <td style="padding:8px 0;color:#0a0a3a;font-size:14px;text-align:right;vertical-align:top">${escapeHtml(String(value))}</td>
        </tr>`,
    )
    .join('');

  return `<table style="width:100%;border-collapse:collapse;margin:0 0 24px">${html}</table>`;
}

export async function sendAdminInvitationEmail({ email, inviterName, inviteUrl }) {
  const safeInviter = escapeHtml(inviterName || 'A Wemray administrator');
  const safeEmail = escapeHtml(email);
  const safeUrl = escapeHtml(inviteUrl);

  return sendEmail({
    to: email,
    subject: 'You’re invited to join the Wemray admin team',
    text: [
      'Hello,',
      '',
      `${inviterName || 'A Wemray administrator'} has invited you to join the Wemray admin team.`,
      'Use the secure link below to choose your password and activate your account:',
      inviteUrl,
      '',
      'This invitation expires in 7 days and can only be used once. If you were not expecting it, you can ignore this email.',
      '',
      'We’re glad to welcome you to the team.',
      'Wemray Technology',
    ].join('\n'),
    html: emailShell(
      'Wemray Admin invitation',
      'You’re invited to join the team.',
      `
        <p style="margin:0 0 16px;line-height:1.65;color:#656590">
          ${safeInviter} has invited you to help manage the Wemray admin workspace using
          <strong>${safeEmail}</strong>. Set a password to activate your administrator account.
        </p>
        <p style="margin:0 0 20px">
          <a href="${safeUrl}" style="display:inline-block;background:#5125d2;color:#fff;text-decoration:none;padding:13px 21px;border-radius:10px;font-weight:700">Accept invitation</a>
        </p>
        <p style="margin:0 0 12px;line-height:1.6;color:#656590">
          This secure invitation expires in <strong>7 days</strong> and can only be used once. If you weren’t expecting it, you can ignore this email.
        </p>
        <p style="margin:0;line-height:1.6;color:#656590">We’re glad to welcome you to the team.<br /><strong style="color:#000066">Wemray Technology</strong></p>
      `,
    ),
  });
}

/**
 * Sent once the first payment lands. Covers both the full-payment case
 * and instalment 1 of 2, so the student always knows what happens next.
 */
export async function sendEnrolmentWelcome({ enrolment, course, balanceKobo = 0, dueDate = '' }) {
  const firstName = escapeHtml(String(enrolment.full_name || '').split(' ')[0] || 'there');
  const title = escapeHtml(course?.title || enrolment.course_title);
  const total = naira(enrolment.total_kobo);
  const paid = naira(enrolment.amount_paid_kobo);

  const rows = [
    ['Course', course?.title || enrolment.course_title],
    ['Reference', enrolment.reference],
    ['Plan', enrolment.plan === 'installment' ? '2 instalments' : 'Full payment'],
    ['Total', `&#8358;${Math.round(Number(enrolment.total_kobo) / 100).toLocaleString('en-NG')}`],
    ['Paid so far', `&#8358;${Math.round(Number(enrolment.amount_paid_kobo) / 100).toLocaleString('en-NG')}`],
  ];

  if (balanceKobo > 0) rows.push(['Balance', `&#8358;${Math.round(Number(balanceKobo) / 100).toLocaleString('en-NG')}`]);
  if (dueDate) rows.push(['Next payment due', dueDate]);
  if (course?.duration) rows.push(['Duration', course.duration]);
  if (course?.classes) rows.push(['Classes', course.classes]);

  const balanceUrl = `${siteUrl()}/academy/enrol/balance?reference=${encodeURIComponent(enrolment.reference)}`;

  const nextSteps =
    balanceKobo > 0
      ? `<p style="margin:0 0 16px;line-height:1.6;color:#656590">Your place is reserved. The remaining <strong>${naira(balanceKobo)}</strong> is due ${dueDate ? `on <strong>${escapeHtml(dueDate)}</strong>` : 'in 30 days'}. <a href="${escapeHtml(balanceUrl)}" style="color:#5125d2;font-weight:700">Pay the balance</a> whenever you are ready.</p>`
      : '<p style="margin:0 0 16px;line-height:1.6;color:#656590">Your place is confirmed and fully paid. Your cohort coordinator will email the class link and schedule before your start date.</p>';

  return sendEmail({
    to: enrolment.email,
    subject: balanceKobo > 0
      ? `You are enrolled in ${course?.title || enrolment.course_title} - ${enrolment.reference}`
      : `Enrolment confirmed - ${course?.title || enrolment.course_title}`,
    replyTo: ADMIN_EMAIL,
    text: [
      `Hi ${firstName},`,
      '',
      `You are enrolled in ${course?.title || enrolment.course_title} with Ray Academy.`,
      `Reference: ${enrolment.reference}`,
      `Total: ${plainNaira(enrolment.total_kobo)}`,
      `Paid: ${plainNaira(enrolment.amount_paid_kobo)}`,
      balanceKobo > 0 ? `Balance: ${plainNaira(balanceKobo)} due ${dueDate || 'in 30 days'}` : '',
      balanceKobo > 0 ? `Pay balance: ${balanceUrl}` : '',
      '',
      'Wemray Technology - Ray Academy',
    ]
      .filter(Boolean)
      .join('\n'),
    html: emailShell(
      'Ray Academy',
      `You&rsquo;re enrolled, ${firstName}.`,
      `
        <p style="margin:0 0 16px;line-height:1.6;color:#656590">
          Thank you for enrolling in <strong>${title}</strong>. Here is everything on record.
        </p>
        ${summaryTable(rows)}
        ${nextSteps}
        <p style="margin:0;line-height:1.6;color:#656590">
          Questions in the meantime? Reply to this email or write to
          <a href="mailto:${escapeHtml(ADMIN_EMAIL)}" style="color:#5125d2">${escapeHtml(ADMIN_EMAIL)}</a>.
        </p>
      `,
    ),
  });
}

/** Payment receipt for a single transaction. */
export async function sendEnrolmentReceipt({ enrolment, course, payment }) {
  const amount = naira(payment.amount_kobo);
  const instalmentLabel = `${payment.installment_no} of ${enrolment.plan === 'installment' ? 2 : 1}`;

  return sendEmail({
    to: enrolment.email,
    subject: `Payment received - ${plainNaira(payment.amount_kobo)} - ${enrolment.reference}`,
    replyTo: ADMIN_EMAIL,
    text: [
      `Payment received: ${plainNaira(payment.amount_kobo)}`,
      `Course: ${course?.title || enrolment.course_title}`,
      `Reference: ${enrolment.reference}`,
      `Instalment: ${instalmentLabel}`,
      `Paystack reference: ${payment.paystack_reference || payment.reference}`,
    ].join('\n'),
    html: emailShell(
      'Payment received',
      `${amount} received.`,
      `
        <p style="margin:0 0 16px;line-height:1.6;color:#656590">
          This is your receipt for <strong>${escapeHtml(course?.title || enrolment.course_title)}</strong>.
        </p>
        ${summaryTable([
          ['Amount', amount],
          ['Instalment', instalmentLabel],
          ['Course reference', enrolment.reference],
          ['Paystack reference', payment.paystack_reference || payment.reference],
          ['Paid to date', naira(enrolment.amount_paid_kobo)],
          ['Course total', naira(enrolment.total_kobo)],
        ])}
        <p style="margin:0;line-height:1.6;color:#656590">
          ${payment.installment_no === 1 ? 'Keep this for your records.' : 'This settles your course fee in full. Thank you.'}
        </p>
      `,
    ),
  });
}

export async function sendRaynovationTrainerInvitationEmail({ email, inviterName, inviteUrl, trackLabel }) {
  const safeInviter = escapeHtml(inviterName || 'A Raynovation administrator');
  const safeEmail = escapeHtml(email);
  const safeUrl = escapeHtml(inviteUrl);
  const safeTrack = escapeHtml(trackLabel);

  return sendEmail({
    to: email,
    subject: `You’re invited to train Raynovation ${safeTrack}`,
    text: [
      'Hello,',
      '',
      `${inviterName || 'A Raynovation administrator'} has invited you to train the ${trackLabel} track in the Raynovation student programme.`,
      `Your access is limited to the ${trackLabel} track.`,
      'Use this secure link to set your password and activate your trainer dashboard:',
      inviteUrl,
      '',
      'This invitation expires in 7 days and can only be used once. If you were not expecting it, you can ignore this email.',
      '',
      'Wemray Technology',
    ].join('\n'),
    html: emailShell(
      'Raynovation trainer invitation',
      `You’re invited to support ${safeTrack}.`,
      `
        <p style="margin:0 0 16px;line-height:1.65;color:#656590">
          ${safeInviter} has invited <strong>${safeEmail}</strong> to train the <strong>${safeTrack}</strong> track in Raynovation.
          Your dashboard will show the students, calendar and learning activities for this track.
        </p>
        <p style="margin:0 0 20px">
          <a href="${safeUrl}" style="display:inline-block;background:#5125d2;color:#fff;text-decoration:none;padding:13px 21px;border-radius:10px;font-weight:700">Set up trainer access</a>
        </p>
        <p style="margin:0;line-height:1.6;color:#656590">This secure invitation expires in <strong>7 days</strong> and can only be used once. If you weren’t expecting it, you can ignore this email.</p>
      `,
    ),
  });
}

/** Admin notification for a new paid enrolment. */
export async function sendEnrolmentNotification({ enrolment, course, balanceKobo = 0 }) {
  const adminLink = `${siteUrl()}/admin/enrolments/${enrolment.id}`;

  const rows = [
    ['Student', enrolment.full_name],
    ['Email', enrolment.email],
    ['Phone', enrolment.phone],
    ['Course', course?.title || enrolment.course_title],
    ['Plan', enrolment.plan === 'installment' ? '2 instalments' : 'Full payment'],
    ['Base price', naira(enrolment.base_price_kobo)],
    ['Discount', enrolment.discount_kobo ? `${naira(enrolment.discount_kobo)} (${enrolment.coupon_code})` : '-'],
    ['Total', naira(enrolment.total_kobo)],
    ['Paid', naira(enrolment.amount_paid_kobo)],
    ['Balance', balanceKobo ? naira(balanceKobo) : '-'],
    ['Reference', enrolment.reference],
  ];

  return sendEmail({
    to: ADMIN_EMAIL,
    subject: `New enrolment: ${course?.title || enrolment.course_title} - ${enrolment.full_name}`,
    replyTo: enrolment.email,
    text: [
      'New paid enrolment from the website.',
      '',
      ...rows.map(([label, value]) => `${label}: ${String(value).replace(/&#8358;/g, 'NGN ')}`),
      '',
      `Open in admin: ${adminLink}`,
    ].join('\n'),
    html: emailShell(
      'New Enrolment',
      escapeHtml(enrolment.full_name),
      `
        ${summaryTable(rows)}
        <p style="margin:0"><a href="${escapeHtml(adminLink)}" style="display:inline-block;background:#5125d2;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700">Open in admin</a></p>
      `,
    ),
  });
}

/** Reminder for an outstanding second instalment. */
export async function sendInstalmentDue({ enrolment, course, amountKobo, dueDate, payUrl }) {
  const amount = naira(amountKobo);

  return sendEmail({
    to: enrolment.email,
    subject: `Balance due for ${course?.title || enrolment.course_title} - ${plainNaira(amountKobo)}`,
    replyTo: ADMIN_EMAIL,
    text: [
      `Your second instalment for ${course?.title || enrolment.course_title} is due.`,
      `Amount: ${plainNaira(amountKobo)}`,
      `Due date: ${dueDate}`,
      payUrl ? `Pay here: ${payUrl}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    html: emailShell(
      'Ray Academy',
      `Your balance is due ${escapeHtml(dueDate)}.`,
      `
        <p style="margin:0 0 16px;line-height:1.6;color:#656590">
          Hi ${escapeHtml(String(enrolment.full_name || '').split(' ')[0] || 'there')}, the second instalment for
          <strong>${escapeHtml(course?.title || enrolment.course_title)}</strong> is now due.
        </p>
        ${summaryTable([
          ['Amount due', amount],
          ['Due date', dueDate],
          ['Course', course?.title || enrolment.course_title],
          ['Reference', enrolment.reference],
        ])}
        ${payUrl ? `<p style="margin:0 0 16px"><a href="${escapeHtml(payUrl)}" style="display:inline-block;background:#5125d2;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700">Pay ${amount}</a></p>` : ''}
        <p style="margin:0;line-height:1.6;color:#656590">If you have already paid, please ignore this email.</p>
      `,
    ),
  });
}

/** Receipt for a Raynovation 1.0 application. */
export async function sendRaynovationApplicationConfirmation({ application, credentials = null }) {
  const firstName = escapeHtml(application.firstName);
  const trackLabel = escapeHtml(application.trackLabel);
  const dashboardUrl = `${raynovationSiteUrl()}/student`;
  const loginUrl = `${raynovationSiteUrl()}/student/login`;
  const temporaryPassword = credentials?.temporaryPassword
    ? escapeHtml(credentials.temporaryPassword)
    : '';
  const passwordText = credentials?.temporaryPassword
    ? `Temporary password: ${credentials.temporaryPassword}`
    : credentials?.existingAccount
      ? 'Use the password for your existing Wemray account to sign in.'
      : 'If you already have a Raynovation student account, use your existing password.';

  return sendRaynovationEmail({
    to: application.email,
    subject: `We received your Raynovation 1.0 application — ${application.reference}`,
    replyTo: ADMIN_EMAIL,
    text: [
      `Hello ${application.firstName},`,
      '',
      'Thank you for trusting us with your story and your hopes for what comes next.',
      'Your application for the Raynovation 1.0 scholarship program has safely reached our team.',
      'We are grateful you chose to take this step with Wemray Technology and Nexab Solutions Ltd.',
      `Your application reference is ${application.reference}.`,
      `Your selected training track is ${application.trackLabel}.`,
      '',
      'Your Raynovation student dashboard is ready.',
      `Sign-in email: ${application.email}`,
      passwordText,
      `Student dashboard: ${dashboardUrl}`,
      `Student sign in: ${loginUrl}`,
      'If this email with your login details does not arrive, open the student sign-in page and use Forgot password.',
      '',
      'This email confirms that we received your application; it is not an offer of a scholarship place.',
      'Our team will review applications with care and contact you at this email address when there is an update.',
      'Until then, please keep your reference safe and be proud of the effort it took to apply.',
      '',
      'With appreciation,',
      'The Raynovation Team',
      'Wemray Technology & Nexab Solutions Ltd',
    ].join('\n'),
    html: emailShell(
      'Your Raynovation journey',
      `We received your application, ${firstName}.`,
      `
        <p style="margin:0 0 16px;line-height:1.6;color:#656590">
          Thank you for trusting us with your story and your hopes for what comes next. Your application for the
          <strong>Raynovation 1.0 scholarship program</strong> has safely reached our team. We are grateful you chose
          to take this step with Wemray Technology and Nexab Solutions Ltd.
        </p>
        ${summaryTable([
          ['Application reference', application.reference],
          ['Training track', trackLabel],
        ])}
        <div style="margin:0 0 22px;padding:18px;border:1px solid #e3def7;border-radius:12px;background:#faf9fe">
          <p style="margin:0 0 10px;color:#000066;font-weight:700">Your student dashboard is ready</p>
          <p style="margin:0 0 8px;line-height:1.6;color:#656590">Sign-in email: <strong>${escapeHtml(application.email)}</strong></p>
          ${temporaryPassword
            ? `<p style="margin:0 0 12px;line-height:1.6;color:#656590">Temporary password: <strong style="color:#000066">${temporaryPassword}</strong></p><p style="margin:0 0 14px;line-height:1.55;color:#656590">You’ll be asked to choose a new password when you first sign in.</p>`
            : `<p style="margin:0 0 14px;line-height:1.55;color:#656590">${escapeHtml(passwordText)}</p>`}
          <p style="margin:0"><a href="${escapeHtml(dashboardUrl)}" style="display:inline-block;background:#5125d2;color:#fff;text-decoration:none;padding:11px 18px;border-radius:9px;font-weight:700">Check scholarship status</a></p>
        </div>
        <p style="margin:0 0 14px;line-height:1.6;color:#656590">If this email with your login details does not arrive, open the <a href="${escapeHtml(loginUrl)}" style="color:#5125d2;font-weight:700">student sign-in page</a> and choose Forgot password.</p>
        <p style="margin:0 0 14px;line-height:1.6;color:#656590">
          This email confirms that we received your application; it is not an offer of a scholarship place. Our team
          will review applications with care and contact you at this email address when there is an update.
        </p>
        <p style="margin:0;line-height:1.6;color:#656590">
          Until then, please keep your reference safe and be proud of the effort it took to apply.<br />
          <strong style="color:#000066">With appreciation,<br />The Raynovation Team</strong>
        </p>
      `,
    ),
  });
}

/** Minimal notification; applicant contact details and answers stay in admin. */
export async function sendRaynovationApplicationNotification({ application }) {
  const adminLink = `${siteUrl()}/admin/raynovation-applications/${application.id}`;
  const applicant = `${application.firstName} ${application.lastName}`;

  return sendRaynovationEmail({
    to: ADMIN_EMAIL,
    subject: `A new Raynovation story is ready for review — ${application.reference}`,
    text: [
      'A new applicant has trusted the Raynovation team with their story and ambitions.',
      'Please give this application the thoughtful review it deserves.',
      `Reference: ${application.reference}`,
      `Applicant: ${applicant}`,
      `Track: ${application.trackLabel}`,
      '',
      `Review the application: ${adminLink}`,
    ].join('\n'),
    html: emailShell(
      'A new application deserves a thoughtful review',
      escapeHtml(applicant),
      `
        ${summaryTable([
          ['Reference', application.reference],
          ['Training track', application.trackLabel],
        ])}
        <p style="margin:0"><a href="${escapeHtml(adminLink)}" style="display:inline-block;background:#5125d2;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700">Review application</a></p>
      `,
    ),
  });
}

/** Sent when an applicant receives a Raynovation scholarship place. */
export async function sendRaynovationAcceptance({ application, decisionSource = 'admin_review', score, possibleScore }) {
  const firstName = escapeHtml(application.firstName);
  const trackLabel = escapeHtml(application.trackLabel);
  const dashboardUrl = `${raynovationSiteUrl()}/student`;
  const isQuizPass = decisionSource === 'quiz_pass';
  const isAdminOverride = decisionSource === 'admin_override';
  const includeCommunity = isQuizPass;
  const communityUrl = includeCommunity ? await getRaynovationCommunityUrl() : null;
  const scoreLine = Number.isFinite(Number(score)) && Number(possibleScore) > 0
    ? `Quiz score: ${score}/${possibleScore} (${Math.round(Number(score) / Number(possibleScore) * 100)}%).`
    : null;
  const decisionMessage = isQuizPass
    ? 'You reached the 50% pass mark, and your scholarship has been granted automatically. Your effort, focus, and courage brought you to this moment. We are proud to welcome you into Raynovation 1.0.'
    : isAdminOverride
      ? 'Your quiz score was below the automatic pass mark, but our team reviewed your readiness commitments and decided to grant you a scholarship place. We believe in what you can build when you are given the opportunity.'
      : 'We are delighted to let you know that you have been accepted for the Raynovation 1.0 scholarship program. Your curiosity, commitment, and willingness to grow have brought you to this moment. We are honoured to welcome you into the program.';

  return sendRaynovationEmail({
    to: application.email,
    subject: `${isQuizPass ? 'You earned a Raynovation scholarship' : 'Your Raynovation scholarship is confirmed'} — ${application.reference}`,
    replyTo: ADMIN_EMAIL,
    text: [
      `Hello ${application.firstName},`,
      '',
      decisionMessage,
      ...(scoreLine ? [scoreLine] : []),
      `Application reference: ${application.reference}`,
      `Training track: ${application.trackLabel}`,
      `Open your student dashboard: ${dashboardUrl}`,
      ...(includeCommunity ? [`Join the Raynovation WhatsApp community: ${communityUrl}`] : []),
      '',
      'Your scholarship place is for your selected training track. Visit your dashboard for updates and next steps.',
      'Take a moment to celebrate what you have achieved. We look forward to learning and building with you.',
      '',
      'Warmly,',
      'The Raynovation Team',
      'Wemray Technology & Nexab Solutions Ltd',
    ].join('\n'),
    html: emailShell(
      'Your scholarship place',
      isQuizPass ? `Congratulations, ${firstName} — you earned it.` : `Congratulations, ${firstName} — your place is confirmed.`,
      `
        <p style="margin:0 0 16px;line-height:1.6;color:#656590">
          ${escapeHtml(decisionMessage)}
        </p>
        ${scoreLine ? `<p style="margin:0 0 16px;color:#656590"><strong>${escapeHtml(scoreLine)}</strong></p>` : ''}
        ${summaryTable([
          ['Application reference', application.reference],
          ['Training track', trackLabel],
        ])}
        <p style="margin:0 0 16px"><a href="${escapeHtml(dashboardUrl)}" style="display:inline-block;background:#5125d2;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700">Open your student dashboard</a></p>
        ${includeCommunity ? `<p style="margin:0 0 14px;line-height:1.6;color:#656590">
          Your scholarship place is for your selected training track. Join your cohort in the official WhatsApp community for updates and next steps.
        </p>
        <p style="margin:0 0 9px"><a href="${escapeHtml(communityUrl)}" style="display:inline-block;background:#16a34a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700">Join the WhatsApp community</a></p>
        <p style="margin:0 0 18px;font-size:12px;line-height:1.6"><a href="${escapeHtml(communityUrl)}" style="color:#5125d2;word-break:break-all">${escapeHtml(communityUrl)}</a></p>` : ''}
        <p style="margin:0;line-height:1.6;color:#656590">
          Take a moment to celebrate what you have achieved. We look forward to learning and building with you.<br />
          <strong style="color:#000066">Warmly,<br />The Raynovation Team</strong>
        </p>
      `,
    ),
  });
}

/** Notifies an applicant when a previously awarded scholarship is withdrawn. */
export async function sendRaynovationScholarshipRevocation({ application }) {
  const firstName = escapeHtml(application.firstName);
  const trackLabel = escapeHtml(application.trackLabel);
  const dashboardUrl = `${raynovationSiteUrl()}/student`;

  return sendRaynovationEmail({
    to: application.email,
    subject: `An important update to your Raynovation scholarship — ${application.reference}`,
    replyTo: ADMIN_EMAIL,
    text: [
      `Hello ${application.firstName},`,
      '',
      'We are writing with an important update about your Raynovation 1.0 scholarship.',
      'We need to correct an earlier update to your application decision: your scholarship place is no longer active.',
      'We understand this news may be difficult, especially after receiving an acceptance.',
      'Your application remains part of the program record, and you can see its current status in your student dashboard.',
      `Application reference: ${application.reference}`,
      `Training track: ${application.trackLabel}`,
      `Student dashboard: ${dashboardUrl}`,
      '',
      'If you would like to discuss this update, please reply to this email. A member of the Raynovation team will respond with care.',
      '',
      'With respect,',
      'The Raynovation Team',
      'Wemray Technology & Nexab Solutions Ltd',
    ].join('\n'),
    html: emailShell(
      'An important scholarship update',
      `Hello, ${firstName}.`,
      `
        <p style="margin:0 0 16px;line-height:1.65;color:#656590">
          We are writing with an important update about your <strong>Raynovation 1.0 scholarship</strong>.
          We need to correct an earlier update to your application decision: your scholarship place is no longer active.
        </p>
        <p style="margin:0 0 16px;line-height:1.65;color:#656590">
          We understand this news may be difficult, especially after receiving an acceptance.
          Your application remains part of the program record, and you can see its current status in your student dashboard.
        </p>
        ${summaryTable([
          ['Application reference', application.reference],
          ['Training track', trackLabel],
        ])}
        <p style="margin:0 0 17px"><a href="${escapeHtml(dashboardUrl)}" style="display:inline-block;background:#5125d2;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700">Open your student dashboard</a></p>
        <p style="margin:0;line-height:1.65;color:#656590">
          If you would like to discuss this update, please reply to this email. A member of the Raynovation team will respond with care.<br />
          <strong style="color:#000066">With respect,<br />The Raynovation Team</strong>
        </p>
      `,
    ),
  });
}

/** Sent when an applicant is not offered a scholarship place in this round. */
export async function sendRaynovationDecline({ application, score, possibleScore, readinessEligible = false }) {
  const firstName = escapeHtml(application.firstName);
  const trackLabel = escapeHtml(application.trackLabel);
  const dashboardUrl = `${raynovationSiteUrl()}/student`;
  const hasQuizScore = Number.isFinite(Number(score)) && Number(possibleScore) > 0;
  const scoreLine = hasQuizScore
    ? `Your quiz score was ${score}/${possibleScore} (${Math.round(Number(score) / Number(possibleScore) * 100)}%), below this cohort's 50% automatic scholarship mark.`
    : null;
  const reviewNote = readinessEligible
    ? 'Your application confirms the equipment, internet access, availability, and guarantor needed for training. The admin team may still review your application and grant a scholarship manually. This is not a promise of selection, but your readiness commitments have been recorded.'
    : null;

  return sendRaynovationEmail({
    to: application.email,
    subject: `${hasQuizScore ? 'Your Raynovation quiz result' : 'An update on your Raynovation application'} — ${application.reference}`,
    replyTo: ADMIN_EMAIL,
    text: [
      `Hello ${application.firstName},`,
      '',
      hasQuizScore
        ? 'Thank you for showing up and giving the Raynovation assessment your effort.'
        : 'Thank you for the time, care, and hope you brought to your Raynovation 1.0 scholarship application.',
      ...(scoreLine ? [scoreLine] : []),
      ...(reviewNote ? [reviewNote] : []),
      'We are sorry that we cannot offer an automatic scholarship place for this cohort. Please come back and apply for the next cohort. This result does not define your ability, your ideas, or the contribution you can make.',
      `Application reference: ${application.reference}`,
      `Training track: ${application.trackLabel}`,
      `You can see your application status in your student dashboard: ${dashboardUrl}`,
      '',
      'We are grateful you considered building with us and hope to welcome you in a future cohort.',
      '',
      'With respect,',
      'The Raynovation Team',
      'Wemray Technology & Nexab Solutions Ltd',
    ].join('\n'),
    html: emailShell(
      'An update from the Raynovation team',
      `Thank you for applying, ${firstName}.`,
      `
        <p style="margin:0 0 16px;line-height:1.6;color:#656590">
          ${hasQuizScore
            ? 'Thank you for showing up and giving the Raynovation assessment your effort. We are grateful you considered building with us.'
            : 'Thank you for the time, care, and hope you brought to your Raynovation 1.0 scholarship application. We are grateful you considered building with us.'}
        </p>
        <p style="margin:0 0 16px;line-height:1.6;color:#656590">
          ${scoreLine ? `${escapeHtml(scoreLine)} ` : ''}We are sorry that we cannot offer an automatic scholarship place for this cohort. We understand this may be disappointing.
        </p>
        ${reviewNote ? `<p style="margin:0 0 16px;line-height:1.6;color:#656590">${escapeHtml(reviewNote)}</p>` : ''}
        <p style="margin:0 0 16px;line-height:1.6;color:#656590">Please come back and apply for the next cohort. This result does not define your ability, your ideas, or the contribution you can make.</p>
        ${summaryTable([
          ['Application reference', application.reference],
          ['Training track', trackLabel],
        ])}
        <p style="margin:0 0 16px"><a href="${escapeHtml(dashboardUrl)}" style="display:inline-block;background:#5125d2;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700">View your application status</a></p>
        <p style="margin:0 0 14px;line-height:1.6;color:#656590">
          We wish you courage and momentum in your next steps, and hope to welcome you into a future cohort.
        </p>
        <p style="margin:0;line-height:1.6;color:#656590">
          With respect,<br /><strong style="color:#000066">The Raynovation Team</strong>
        </p>
      `,
    ),
  });
}

export async function sendRaynovationStudentPasswordReset({ email, firstName, resetUrl }) {
  const greeting = escapeHtml(firstName || 'there');
  const safeUrl = escapeHtml(resetUrl);

  return sendRaynovationEmail({
    to: email,
    subject: 'Reset your Raynovation student dashboard password',
    replyTo: ADMIN_EMAIL,
    text: [
      `Hello ${firstName || 'there'},`,
      '',
      'We received a request to reset the password for your Raynovation student dashboard.',
      'Use this secure link to choose a new password. It expires in one hour and can only be used once:',
      resetUrl,
      '',
      'If you did not request this change, you can ignore this email. Your current password will continue to work.',
      '',
      'With care,',
      'The Raynovation Team',
    ].join('\n'),
    html: emailShell(
      'Raynovation student dashboard',
      'Choose a new password.',
      `
        <p style="margin:0 0 16px;line-height:1.6;color:#656590">Hello ${greeting}, we received a request to reset the password for your Raynovation student dashboard.</p>
        <p style="margin:0 0 20px"><a href="${safeUrl}" style="display:inline-block;background:#5125d2;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700">Reset my password</a></p>
        <p style="margin:0 0 14px;line-height:1.6;color:#656590">This secure link expires in <strong>one hour</strong> and can only be used once.</p>
        <p style="margin:0;line-height:1.6;color:#656590">If you did not request this change, you can ignore this email. Your current password will continue to work.<br /><strong style="color:#000066">With care,<br />The Raynovation Team</strong></p>
      `,
    ),
  });
}
