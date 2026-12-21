'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BookOpen,
  CalendarDays,
  ContactRound,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  MessageCircle,
  Sparkles,
  Tags,
  UsersRound,
} from 'lucide-react';

const LINKS = [
  { href: '/admin', label: 'Enquiries', exact: true, Icon: ContactRound },
  { href: '/admin/enrolments', label: 'Enrolments', Icon: GraduationCap },
  { href: '/admin/raynovation-applications', label: 'Raynovation Applications', Icon: Sparkles },
  { href: '/admin/raynovation-tracks', label: 'Raynovation Tracks', Icon: Tags },
  { href: '/admin/raynovation-quizzes', label: 'Raynovation Quizzes', Icon: ClipboardCheck },
  { href: '/admin/raynovation-community', label: 'Raynovation Community', Icon: MessageCircle },
  { href: '/admin/courses', label: 'Courses', Icon: BookOpen },
  { href: '/admin/tracks', label: 'Tracks', Icon: Tags },
  { href: '/admin/events', label: 'Events', Icon: CalendarDays },
  { href: '/admin/audits', label: 'SEO Audits', Icon: Activity },
  { href: '/admin/team', label: 'Administrators', Icon: UsersRound },
];

export default function AdminNav({ onNavigate }) {
  const pathname = usePathname();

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
    </nav>
  );
}
