import Link from 'next/link';
import { ArrowUpRight, LockKeyhole, UserRound } from 'lucide-react';
import StudentDashboardShell from '../StudentDashboardShell';
import StudentProfileForm from '../StudentProfileForm';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';

export const metadata = { title: 'Student profile | Raynovation' };

export default async function StudentProfilePage() {
  const { student } = await requireRaynovationStudent();
  const fallbackName = student.name?.trim() || 'Raynovation student';
  const profileImageUrl = student.has_profile_image
    ? '/api/raynovation/student/profile-photo?v=' + encodeURIComponent(String(student.profile_updated_at || '')) : null;
  const stateLabel = ['accepted', 'selected'].includes(student.status) ? 'Scholarship student' : 'Applicant';

  return (
    <StudentDashboardShell student={student} activeSection="profile">
      <main className="ryst-content ryst-profile-content">
        <header className="ryst-profile-hero">
          <div><span className="ryst-eyebrow">YOUR STUDENT SPACE</span><h1>Profile and certificate details</h1><p>Keep your details current and make sure your name is ready for your certificate.</p></div>
          <span className="ryst-profile-hero-icon" aria-hidden="true"><UserRound size={24} /></span>
        </header>
        <div className="ryst-profile-layout">
          <StudentProfileForm
            profile={{ ...student, email: student.email }}
            fallbackName={fallbackName}
            profileImageUrl={profileImageUrl}
          />
          <aside className="ryst-profile-aside">
            <section className="ryst-profile-summary">
              <span className="ryst-eyebrow">YOUR PROGRAMME</span>
              <h2>{student.track_label}</h2>
              <span className="ryst-profile-status">{stateLabel}</span>
              <p>Your calendar, classes and learning tasks are connected to this track.</p>
              <Link href="/student/calendar">View your calendar <ArrowUpRight size={15} aria-hidden="true" /></Link>
            </section>
            <section className="ryst-profile-security">
              <span className="ryst-profile-security-icon"><LockKeyhole size={17} aria-hidden="true" /></span>
              <h2>Account security</h2>
              <p>Choose a strong password and keep it private.</p>
              <Link href="/student/change-password">Change password <ArrowUpRight size={14} aria-hidden="true" /></Link>
            </section>
            <p className="ryst-profile-certificate-note">Certificate names are saved when a certificate is issued. Updating this profile won’t change a certificate that has already been issued.</p>
          </aside>
        </div>
      </main>
    </StudentDashboardShell>
  );
}
