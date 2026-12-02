import { redirect } from 'next/navigation';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import ChangeStudentPasswordForm from '../ChangeStudentPasswordForm';

export default async function ChangeRaynovationPasswordPage() {
  const { student } = await requireRaynovationStudent();
  if (!student.must_change_password) redirect('/raynovation/student');

  return (
    <section className="ryst-auth-wrap">
      <a className="ryst-brand" href="/raynovation"><span>R</span> RAYNOVATION <small>STUDENT PORTAL</small></a>
      <div className="ryst-auth-card">
        <span className="ryst-eyebrow">ONE QUICK SECURITY STEP</span>
        <h1>Make this account yours.</h1>
        <p>Choose a private password before opening your student dashboard. Keep it somewhere safe.</p>
        <ChangeStudentPasswordForm />
      </div>
    </section>
  );
}
