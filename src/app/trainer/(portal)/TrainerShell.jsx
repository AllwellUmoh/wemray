'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { CalendarDays, LayoutDashboard, ListChecks, UsersRound } from 'lucide-react';
import TrainerLogoutButton from './TrainerLogoutButton';

const NAV = [
  { href: '/trainer', label: 'Overview', Icon: LayoutDashboard, exact: true },
  { href: '/trainer/students', label: 'Students', Icon: UsersRound },
  { href: '/trainer/calendar', label: 'Calendar', Icon: CalendarDays },
  { href: '/trainer/tasks', label: 'Tasks and reviews', Icon: ListChecks },
];

export default function TrainerShell({ name, tracks, children }) {
  const pathname = usePathname();
  return <div className="trainer-shell">
    <aside className="trainer-sidebar">
      <Link className="trainer-sidebar-brand" href="/trainer">
        <Image src="/logo.png" alt="" width={34} height={34} />
        <span>RAYNOVATION<small>TRAINER WORKSPACE</small></span>
      </Link>
      <p className="trainer-sidebar-label">YOUR WORKSPACE</p>
      <nav className="trainer-nav" aria-label="Trainer dashboard">
        {NAV.map(({ href, label, Icon, exact }) => {
          const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + '/');
          return <Link key={href} href={href} className={active ? 'is-active' : ''} aria-current={active ? 'page' : undefined}>
            <Icon size={17} strokeWidth={1.8} aria-hidden="true" />{label}
          </Link>;
        })}
      </nav>
      <div className="trainer-sidebar-bottom">
        <span className="trainer-avatar" aria-hidden="true">{(name || 'T').trim().charAt(0).toUpperCase()}</span>
        <span className="trainer-sidebar-person"><strong>{name || 'Trainer'}</strong><small>{tracks.map((track) => track.track_label).join(' · ')}</small></span>
        <TrainerLogoutButton />
      </div>
    </aside>
    <div className="trainer-work-area">
      <header className="trainer-topbar"><span><strong>Trainer workspace</strong><small>{tracks.map((track) => track.track_label).join(' · ')}</small></span><span className="trainer-topbar-name">{name || 'Trainer'}</span></header>
      {children}
      <footer className="trainer-footer">Wemray Technology <span>·</span> Raynovation trainer portal</footer>
    </div>
  </div>;
}
