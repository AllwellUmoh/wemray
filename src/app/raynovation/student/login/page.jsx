import { redirect } from 'next/navigation';
import { getRaynovationStudentContext } from '@/lib/raynovation/student-auth';
import StudentLoginForm from '../StudentLoginForm';

export default async function RaynovationStudentLoginPage({ searchParams }) {
  const context = await getRaynovationStudentContext();
  if (context) redirect(context.student.must_change_password ? '/student/change-password' : '/student');
  const params = await searchParams;
  const next = typeof params?.next === 'string' && /^\/(?:quiz\/[a-z0-9-]+|student(?:\/[a-z0-9/-]+)?)$/.test(params.next)
    ? params.next
    : '/student';

  return (
    <section className="ryst-auth-wrap">
      <a className="ryst-brand" href="/" aria-label="Raynovation home"><span>R</span> RAYNOVATION <small>STUDENT PORTAL</small></a>
      <StudentLoginForm passwordReset={params?.reset === '1'} callbackURL={next} />
      <a className="ryst-back-link" href="/">Back to Raynovation</a>
    </section>
  );
}
