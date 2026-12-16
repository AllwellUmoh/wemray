import { NextResponse, type NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';
import { LEGACY_RAYNOVATION_HOST, RAYNOVATION_HOST } from '@/lib/raynovation/site-url';

const WEMRAY_HOSTS = new Set(['wemray.com', 'www.wemray.com']);

function rewrite(request: NextRequest, pathname: string) {
  const destination = request.nextUrl.clone();
  destination.pathname = pathname;
  return NextResponse.rewrite(destination);
}

function canonicalRaynovationPath(pathname: string) {
  return pathname.replace(/^\/raynovation(?=\/|$)/, '') || '/';
}

function redirectToRaynovation(request: NextRequest, pathname: string) {
  const destination = request.nextUrl.clone();
  destination.protocol = 'https:';
  destination.hostname = RAYNOVATION_HOST;
  destination.port = '';
  destination.pathname = pathname;
  return NextResponse.redirect(destination, 308);
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hostname = (request.headers.get('host') || request.nextUrl.hostname)
    .split(':')[0]
    .toLowerCase();

  if (hostname === LEGACY_RAYNOVATION_HOST) {
    return redirectToRaynovation(request, canonicalRaynovationPath(pathname));
  }

  if (WEMRAY_HOSTS.has(hostname)) {
    if (pathname === '/raynovation' || pathname.startsWith('/raynovation/')) {
      return redirectToRaynovation(request, canonicalRaynovationPath(pathname));
    }
  }

  if (hostname === RAYNOVATION_HOST) {
    if (pathname === '/raynovation' || pathname.startsWith('/raynovation/')) {
      const destination = request.nextUrl.clone();
      destination.pathname = canonicalRaynovationPath(pathname);
      return NextResponse.redirect(destination, 308);
    }

    if (pathname === '/') return rewrite(request, '/raynovation');
    if (pathname === '/apply' || pathname.startsWith('/apply/')) {
      return rewrite(request, pathname.replace(/^\/apply/, '/raynovation/apply'));
    }
    if (pathname === '/student' || pathname.startsWith('/student/')) {
      return rewrite(request, pathname.replace(/^\/student/, '/raynovation/student'));
    }
    if (pathname === '/quiz' || pathname.startsWith('/quiz/')) {
      return rewrite(request, pathname.replace(/^\/quiz/, '/raynovation/quiz'));
    }
  }

  if (pathname !== '/admin' && !pathname.startsWith('/admin/')) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/admin/login') || pathname.startsWith('/admin/invite/')) {
    return NextResponse.next();
  }

  const sessionCookie = getSessionCookie(request);
  if (!sessionCookie) {
    const loginUrl = new URL('/admin/login', request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)'],
};
