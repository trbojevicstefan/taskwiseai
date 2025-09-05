// src/middleware.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const APP_HOST = 'app.taskwise.ai';
const ROOT_HOST = 'taskwise.ai';

// Add localhosts for development testing
// NOTE: For local testing, you will need to edit your hosts file to map
// 127.0.0.1 to localhost, app.localhost
const LOCAL_APP_HOST = 'app.localhost:9002';
const LOCAL_ROOT_HOST = 'localhost:9002';


export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  const hostname = request.headers.get('host') || '';

  const isAppHost = hostname === APP_HOST || hostname === LOCAL_APP_HOST;
  const isRootHost = hostname === ROOT_HOST || hostname === LOCAL_ROOT_HOST;

  const { pathname } = request.nextUrl;

  // Prevent redirect loops for the root path on the root domain
  if (isRootHost && pathname === '/') {
    return NextResponse.next();
  }
  
  // Rewrite requests for /login and /signup on the root domain to the app domain
  if (isRootHost && (pathname === '/login' || pathname === '/signup')) {
      url.hostname = APP_HOST;
      if (hostname === LOCAL_ROOT_HOST) {
        url.hostname = 'app.localhost';
      }
      return NextResponse.rewrite(url);
  }

  // On the app subdomain, the root path `/` should redirect to the main landing page domain
  if (isAppHost && pathname === '/') {
    url.hostname = ROOT_HOST;
     // In local dev, use the local root host
    if (hostname === LOCAL_APP_HOST) {
        url.hostname = 'localhost';
    }
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public assets
     * - api routes
     */
    '/((?!_next/static|_next/image|favicon.ico|api/|.*\\..*).*)',
  ],
};
