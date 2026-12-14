import { NextResponse } from 'next/server';

const RAYNOVATION_HOST = 'ranovation.wemray.com';
const WEMRAY_HOSTS = new Set(['wemray.com', 'www.wemray.com']);

function rewrite(request, pathname) {
  const destination = request.nextUrl.clone();
  destination.pathname = pathname;
  return NextResponse.rewrite(destination);
}

export function proxy(request) {
  const hostname = (request.headers.get('host') || '').split(':')[0].toLowerCase();
  if (WEMRAY_HOSTS.has(hostname)) {
    const pathname = request.nextUrl.pathname;
    if (pathname === '/raynovation' || pathname.startsWith('/raynovation/')) {
      const destination = request.nextUrl.clone();
      destination.protocol = 'https:';
      destination.hostname = RAYNOVATION_HOST;
      destination.port = '';
      destination.pathname = pathname.replace(/^\/raynovation(?=\/|$)/, '') || '/';
      return NextResponse.redirect(destination, 308);
    }
  }
  if (hostname !== RAYNOVATION_HOST) return NextResponse.next();

  const pathname = request.nextUrl.pathname;
  if (pathname === '/raynovation' || pathname.startsWith('/raynovation/')) {
    const destination = request.nextUrl.clone();
    destination.pathname = pathname.replace(/^\/raynovation(?=\/|$)/, '') || '/';
    return NextResponse.redirect(destination, 307);
  }

  if (pathname === '/') {
    return rewrite(request, '/raynovation');
  }
  if (pathname === '/apply' || pathname.startsWith('/apply/')) {
    return rewrite(request, pathname.replace(/^\/apply/, '/raynovation/apply'));
  }
  if (pathname === '/student' || pathname.startsWith('/student/')) {
    return rewrite(request, pathname.replace(/^\/student/, '/raynovation/student'));
  }
  if (pathname === '/quiz' || pathname.startsWith('/quiz/')) {
    return rewrite(request, pathname.replace(/^\/quiz/, '/raynovation/quiz'));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)'],
};
