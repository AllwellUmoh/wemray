import Link from 'next/link';
import { getActiveStudentPasswordReset } from '@/lib/raynovation/student-auth';
import ResetStudentPasswordForm from '../../ResetStudentPasswordForm';

export default async function ResetRaynovationPasswordPage({ params }) {
  const { token } = await params;
  const reset = await getActiveStudentPasswordReset(token);

  return (
    <section className="ryst-auth-wrap">
      <a className="ryst-brand" href="/raynovation"><span>R</span> RAYNOVATION <small>STUDENT PORTAL</small></a>
      <div className="ryst-auth-card">
        <span className="ryst-eyebrow">ACCOUNT RECOVERY</span>
        <h1>Choose a new password.</h1>
        {reset ? <ResetStudentPasswordForm token={token} /> : <p className="ryst-alert">This reset link is invalid or has expired. Request a new link to continue.</p>}
        <Link className="ryst-auth-subtle-link" href="/raynovation/student/forgot-password">Request another reset link</Link>
      </div>
      <Link className="ryst-back-link" href="/raynovation/student/login">Back to sign in</Link>
    </section>
  );
}
