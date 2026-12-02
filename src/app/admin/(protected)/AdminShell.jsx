'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Menu, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import AdminNav from './AdminNav';
import LogoutButton from './LogoutButton';

export default function AdminShell({ adminName, children }) {
  const [openPath, setOpenPath] = useState(null);
  const menuButtonRef = useRef(null);
  const pathname = usePathname();
  const sidebarOpen = openPath === pathname;

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenPath(null);
        menuButtonRef.current?.focus();
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sidebarOpen]);

  function closeSidebar() {
    setOpenPath(null);
    menuButtonRef.current?.focus();
  }

  return (
    <div className="admin-body">
      <div className="admin-mobile-bar">
        <button
          ref={menuButtonRef}
          className="admin-mobile-toggle"
          type="button"
          aria-label={sidebarOpen ? 'Close admin navigation' : 'Open admin navigation'}
          aria-expanded={sidebarOpen}
          aria-controls="admin-sidebar"
          onClick={() => setOpenPath((current) => (current === pathname ? null : pathname))}
        >
          {sidebarOpen ? <X aria-hidden="true" size={21} /> : <Menu aria-hidden="true" size={21} />}
        </button>
        <Link className="admin-mobile-brand" href="/admin" aria-label="Wemray admin dashboard">
          <Image src="/logo.png" alt="" width={32} height={32} />
          <span>WEMRAY <small>Admin</small></span>
        </Link>
        <span className="admin-mobile-user">{adminName || 'Administrator'}</span>
      </div>

      {sidebarOpen ? (
        <button
          className="admin-sidebar-backdrop"
          type="button"
          tabIndex={-1}
          aria-label="Close admin navigation"
          onClick={closeSidebar}
        />
      ) : null}

      <div className="admin-shell">
        <aside id="admin-sidebar" className={`admin-sidebar${sidebarOpen ? ' is-open' : ''}`}>
          <div className="admin-brand">
            <Image src="/logo.png" alt="" width={32} height={32} />
            <span>
              WEMRAY
              <small>Admin workspace</small>
            </span>
            <button
              className="admin-sidebar-close"
              type="button"
              aria-label="Close admin navigation"
              onClick={closeSidebar}
            >
              <X aria-hidden="true" size={20} />
            </button>
          </div>

          <AdminNav onNavigate={closeSidebar} />

          <div className="admin-sidebar-footer">
            <Link href="/">View website</Link>
            <LogoutButton />
          </div>
        </aside>

        <main className="admin-main">{children}</main>
      </div>
    </div>
  );
}
