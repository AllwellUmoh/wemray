import Link from 'next/link';
import { Award, CalendarDays, ClipboardCheck, FlaskConical, GraduationCap, ListChecks, MessageCircle, Sparkles, Tags } from 'lucide-react';
import { requireAdmin } from '@/lib/admin-auth';
import { getTrackSwitchingState } from '@/lib/raynovation/track-switching';
import TrackSwitchingControl from './TrackSwitchingControl';

export const metadata = { title: 'Raynovation Workspace | Wemray Admin' };

const areas = [
  { href: '/admin/raynovation-applications', title: 'Applications', Icon: GraduationCap, description: 'Review applicants and scholarship decisions.' },
  { href: '/admin/raynovation-tracks', title: 'Tracks', Icon: Tags, description: 'Manage the training choices available to applicants.' },
  { href: '/admin/raynovation-quizzes', title: 'Quizzes', Icon: ClipboardCheck, description: 'Create, schedule and manage assessments.' },
  { href: '/admin/raynovation-community', title: 'Community', Icon: MessageCircle, description: 'Update the student WhatsApp invitation.' },
  { href: '/admin/raynovation/calendar', title: 'Calendar', Icon: CalendarDays, description: 'Create track calendars and schedule classes.' },
  { href: '/admin/raynovation/tasks', title: 'Tasks', Icon: ListChecks, description: 'Publish learning activities, review submissions and give feedback.' },
  { href: '/admin/raynovation/pilot', title: 'Pilot', Icon: FlaskConical, description: 'Preview a sample week, record checks and release the full schedule.' },
  { href: '/admin/raynovation/progress', title: 'Attendance and certificates', Icon: Award, description: 'Review attendance and task completion, then issue eligible certificates.' },
];

export default async function RaynovationAdminHome() {
  await requireAdmin();
  const switching = await getTrackSwitchingState();
  return (
    <div className="rl-admin-page rl-raynovation-overview">
      <header className="rl-admin-heading">
        <span className="rl-kicker"><Sparkles size={15} aria-hidden="true" /> Raynovation workspace</span>
        <h1>Raynovation</h1>
        <p>Manage the scholarship programme and its learning schedule from one place.</p>
      </header>
      <section className="rl-panel">
        <h2>Student track changes</h2>
        <p className="rl-muted">Open a window for scholarship students to switch tracks once. Close it when the window ends.</p>
        <TrackSwitchingControl initialOpen={switching.isOpen} />
      </section>
      <div className="rl-hub-grid">
        {areas.map(({ href, title, description, Icon }) => (
          <Link className="rl-hub-card" href={href} key={href}>
            <span className="rl-hub-icon"><Icon size={23} aria-hidden="true" /></span>
            <strong>{title}</strong><span>{description}</span>
            <span className="rl-hub-open">Open {title} <span aria-hidden="true">→</span></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
