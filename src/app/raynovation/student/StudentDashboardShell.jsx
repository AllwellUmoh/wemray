import Link from 'next/link';
import Image from 'next/image';
import { Award, CalendarDays, ListChecks } from 'lucide-react';
import StudentLogoutButton from './StudentLogoutButton';
import QuizAvailableModal from './QuizAvailableModal';
import CommunityInvitePrompt from './CommunityInvitePrompt';
import LiveClassModal from './LiveClassModal';
import { getRaynovationCommunityUrl } from '@/lib/raynovation/community';

const disabledItems = ['Learning materials'];

export default async function StudentDashboardShell({ student, children, activeSection = 'overview', quizAlert = null, communityEligible = false }) {
  const firstName = student.name?.trim().split(/\s+/)[0] || 'Student';
  const displayName = student.display_name?.trim() || student.name?.trim() || 'Student';
  const profilePhoto = student.has_profile_image
    ? '/api/raynovation/student/profile-photo?v=' + encodeURIComponent(String(student.profile_updated_at || '')) : null;
  const communityUrl = communityEligible ? await getRaynovationCommunityUrl() : null;
  return (
    <div className="ryst-dashboard">
      <aside className="ryst-sidebar">
        <Link className="ryst-brand ryst-sidebar-brand" href="/"><span>R</span> RAYNOVATION <small>STUDENT PORTAL</small></Link>
        <p className="ryst-nav-caption">STUDENT SPACE</p>
        <nav className="ryst-nav" aria-label="Student dashboard">
          <Link className={`ryst-nav-item${activeSection === 'overview' ? ' ryst-nav-active' : ''}`} href="/student" aria-current={activeSection === 'overview' ? 'page' : undefined}><i>01</i> Overview</Link>
          <Link className={`ryst-nav-item ryst-nav-calendar${activeSection === 'calendar' ? ' ryst-nav-active' : ''}`} href="/student/calendar" aria-current={activeSection === 'calendar' ? 'page' : undefined}><i aria-hidden="true"><CalendarDays size={15} /></i> Calendar</Link>
          <Link className={`ryst-nav-item ryst-nav-calendar${activeSection === 'tasks' ? ' ryst-nav-active' : ''}`} href="/student/tasks" aria-current={activeSection === 'tasks' ? 'page' : undefined}><i aria-hidden="true"><ListChecks size={15} /></i> Tasks</Link>
          <Link className={`ryst-nav-item${activeSection === 'quiz' ? ' ryst-nav-active' : ''}`} href="/student/quiz" aria-current={activeSection === 'quiz' ? 'page' : undefined}><i>02</i> Quiz</Link>
          <span className="ryst-nav-caption ryst-nav-section-title">YOUR PROGRAM</span>
          <Link className={`ryst-nav-item ryst-nav-calendar${activeSection === 'certificates' ? ' ryst-nav-active' : ''}`} href="/student/certificates" aria-current={activeSection === 'certificates' ? 'page' : undefined}><i aria-hidden="true"><Award size={15} /></i> Certificates</Link>
          {disabledItems.map((item) => <span key={item} className="ryst-nav-item ryst-nav-disabled" aria-disabled="true"><i>—</i>{item}<small>Coming soon</small></span>)}
          <span className="ryst-nav-caption ryst-nav-section-title">ACCOUNT</span>
          <Link className={`ryst-nav-item ryst-nav-calendar${activeSection === 'profile' ? ' ryst-nav-active' : ''}`} href="/student/profile" aria-current={activeSection === 'profile' ? 'page' : undefined}><i aria-hidden="true">◎</i> Profile</Link>
        </nav>
        <div className="ryst-sidebar-bottom">
          <Link className="ryst-sidebar-profile" href="/student/profile" aria-label={'Edit profile for ' + displayName}>
            <span className="ryst-avatar" aria-hidden="true">{profilePhoto ? <Image src={profilePhoto} alt="" width={36} height={36} unoptimized /> : displayName.charAt(0).toUpperCase()}</span>
            <span className="ryst-sidebar-user"><strong>{displayName}</strong><small>{firstName === displayName ? 'Raynovation student' : 'Student profile'}</small></span>
          </Link>
          <StudentLogoutButton />
        </div>
      </aside>
      <section className="ryst-main">
        <header className="ryst-topbar"><div><span className="ryst-eyebrow">RAYNOVATION 1.0</span><strong>Student dashboard</strong></div><Link className="ryst-topbar-name" href="/student/profile">{displayName}</Link></header>
        {children}
        <footer className="ryst-footer">Wemray Technology <span>·</span> In partnership with Nexab Solutions Ltd</footer>
      </section>
      {quizAlert ? <QuizAvailableModal quiz={quizAlert} /> : null}
      {['accepted', 'selected'].includes(student.status) ? <LiveClassModal /> : null}
      {communityEligible ? <CommunityInvitePrompt
        studentId={student.user_id}
        loginAt={student.last_login_at}
        joinedAt={student.community_joined_at}
        quizSlug={quizAlert?.slug || null}
        communityUrl={communityUrl}
      /> : null}
    </div>
  );
}
