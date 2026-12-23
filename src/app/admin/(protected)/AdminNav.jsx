'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  ContactRound,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  MessageCircle,
  Sparkles,
  Tags,
  UsersRound,
} from 'lucide-react';

const LINKS = [
  { href: '/admin', label: 'Enquiries', exact: true, Icon: ContactRound },
  { href: '/admin/enrolments', label: 'Enrolments', Icon: GraduationCap },
  { href: '/admin/courses', label: 'Courses', Icon: BookOpen },
  { href: '/admin/tracks', label: 'Tracks', Icon: Tags },
  { href: '/admin/events', label: 'Events', Icon: CalendarDays },
  { href: '/admin/audits', label: 'SEO Audits', Icon: Activity },
  { href: '/admin/team', label: 'Administrators', Icon: UsersRound },
];

const RAYNOVATION_LINKS = [
  { href: '/admin/raynovation', label: 'Overview', Icon: LayoutDashboard, exact: true },
  { href: '/admin/raynovation-applications', label: 'Applications', Icon: GraduationCap },
  { href: '/admin/raynovation-tracks', label: 'Tracks', Icon: Tags },
  { href: '/admin/raynovation/trainers', label: 'Trainers', Icon: UsersRound },
  { href: '/admin/raynovation-quizzes', label: 'Quizzes', Icon: ClipboardCheck },
  { href: '/admin/raynovation-community', label: 'Community', Icon: MessageCircle },
  { href: '/admin/raynovation/calendar', label: 'Calendars', Icon: CalendarDays },
  { href: '/admin/raynovation/tasks', label: 'Tasks', Icon: ListChecks },
  { href: '/admin/raynovation/pilot', label: 'Pilot', Icon: Sparkles },
  { href: '/admin/raynovation/progress', label: 'Attendance and certificates', Icon: Award },
];

export default function AdminNav({ onNavigate }) {
  const pathname = usePathname();
  const raynovationActive = RAYNOVATION_LINKS.some((link) => link.exact
    ? pathname === link.href
    : pathname === link.href || pathname.startsWith(link.href + '/'));
  const [raynovationOpen, setRaynovationOpen] = useState(raynovationActive);

  useEffect(() => {
    if (raynovationActive) setRaynovationOpen(true);
  }, [pathname, raynovationActive]);

  return (
    <nav className="admin-nav" aria-label="Admin navigation">
      {LINKS.map((link) => {
        const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);
        const Icon = link.Icon || LayoutDashboard;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={active ? 'active' : ''}
            aria-current={active ? 'page' : undefined}
            onClick={onNavigate}
          >
            <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
            {link.label}
          </Link>
        );
      })}
      <div className="admin-nav-group">
        <button className={`admin-nav-group-toggle${raynovationActive ? ' active' : ''}`} type="button"
          aria-expanded={raynovationOpen} aria-controls="admin-raynovation-links" onClick={() => setRaynovationOpen((open) => !open)}>
          <Sparkles aria-hidden="true" size={18} strokeWidth={1.8} />
          <span>Raynovation</span>
          <ChevronDown className={raynovationOpen ? 'is-expanded' : ''} aria-hidden="true" size={16} strokeWidth={2} />
        </button>
        {raynovationOpen ? <div className="admin-nav-submenu" id="admin-raynovation-links">
          {RAYNOVATION_LINKS.map(({ href, label, Icon, exact }) => {
            const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + '/');
            return <Link key={href} href={href} className={active ? 'active' : ''}
              aria-current={active ? 'page' : undefined} onClick={onNavigate}>
              <Icon aria-hidden="true" size={15} strokeWidth={1.8} /><span>{label}</span>
            </Link>;
          })}
        </div> : null}
      </div>
    </nav>
  );
}
