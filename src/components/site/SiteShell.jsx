'use client';

import { useEffect, useState } from 'react';
import AssistantLauncher from '../layout/AssistantLauncher';
import FooterMarkup from '../layout/FooterMarkup';
import HeaderMarkup from '../layout/HeaderMarkup';
import MobileMenuMarkup from '../layout/MobileMenuMarkup';
import ScrollToTop from '../layout/ScrollToTop';
import useSiteEffects from '../../lib/useSiteEffects';

export default function SiteShell({ children }) {
  const [account, setAccount] = useState(null);
  const [accountLoading, setAccountLoading] = useState(true);
  useSiteEffects();

  useEffect(() => {
    const controller = new AbortController();
    async function loadAccount() {
      try {
        const response = await fetch('/api/site-navigation', { cache: 'no-store', signal: controller.signal });
        if (response.ok) setAccount((await response.json()).account || null);
      } catch (error) {
        if (error.name === 'AbortError') return;
      } finally {
        if (!controller.signal.aborted) setAccountLoading(false);
      }
    }
    loadAccount();
    window.addEventListener('focus', loadAccount);
    return () => {
      controller.abort();
      window.removeEventListener('focus', loadAccount);
    };
  }, []);

  return (
    <>
      <HeaderMarkup account={account} accountLoading={accountLoading} />
      <MobileMenuMarkup account={account} accountLoading={accountLoading} />
      <ScrollToTop />
      {children}
      <FooterMarkup />
      <AssistantLauncher />
    </>
  );
}
