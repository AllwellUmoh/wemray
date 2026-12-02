import Link from 'next/link';
import ForgotStudentPasswordForm from '../ForgotStudentPasswordForm';

export default function ForgotRaynovationPasswordPage() {
  return (
    <section className="ryst-auth-wrap">
      <a className="ryst-brand" href="/raynovation"><span>R</span> RAYNOVATION <small>STUDENT PORTAL</small></a>
      <div className="ryst-auth-card">
        <span className="ryst-eyebrow">ACCOUNT RECOVERY</span>
        <h1>Reset your password.</h1>
        <p>Enter the email address from your Raynovation application. If there is an eligible student account, we’ll send a secure reset link.</p>
        <ForgotStudentPasswordForm />
        <Link className="ryst-auth-subtle-link" href="/raynovation/student/login">Back to sign in</Link>
      </div>
      <Link className="ryst-back-link" href="/raynovation">Back to Raynovation</Link>
    </section>
  );
}
