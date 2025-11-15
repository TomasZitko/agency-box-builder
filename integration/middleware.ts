// =====================================================
// UNIFIED PLATFORM MIDDLEWARE - Dual-Routing Logic
// =====================================================
// This middleware handles routing for both B2C users and Agency users
// - B2C users (role: 'user') → /app/dashboard
// - Agency users (role: 'agency') → /app/agency/dashboard

import { createMiddlewareClient } from '@supabase/auth-helpers-nextjs';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();
  const supabase = createMiddlewareClient({ req, res });

  // Refresh session if expired
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const { pathname } = req.nextUrl;

  // =====================================================
  // PUBLIC ROUTES - No authentication required
  // =====================================================
  const publicRoutes = [
    '/',
    '/login',
    '/signup',
    '/signup/agency',
    '/signup/user',
    '/auth/callback',
    '/forgot-password',
    '/reset-password',
    '/pricing',
    '/about',
    '/contact',
  ];

  if (publicRoutes.includes(pathname) || pathname.startsWith('/api/')) {
    return res;
  }

  // =====================================================
  // AUTHENTICATION CHECK
  // =====================================================
  // Redirect to login if not authenticated
  if (!session) {
    const redirectUrl = req.nextUrl.clone();
    redirectUrl.pathname = '/login';
    redirectUrl.searchParams.set('redirectTo', pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // =====================================================
  // USER ROLE DETECTION
  // =====================================================
  // Determine user type from:
  // 1. User metadata (set during signup)
  // 2. Database lookup (agency_members table)

  let userType: 'agency' | 'user' | null = null;
  let agencyId: string | null = null;

  // Method 1: Check user metadata
  const userMetadata = session.user.user_metadata;
  if (userMetadata?.type === 'agency') {
    userType = 'agency';
  } else if (userMetadata?.type === 'user' || userMetadata?.type === 'b2c') {
    userType = 'user';
  }

  // Method 2: Fallback to database lookup
  if (!userType) {
    const { data: agencyMember } = await supabase
      .from('agency_members')
      .select('agency_id, role')
      .eq('user_id', session.user.id)
      .single();

    if (agencyMember) {
      userType = 'agency';
      agencyId = agencyMember.agency_id;
    } else {
      userType = 'user'; // Default to B2C user
    }
  }

  // =====================================================
  // DUAL-ROUTING LOGIC
  // =====================================================

  // Case 1: Agency user trying to access B2C dashboard
  if (userType === 'agency' && pathname.startsWith('/app') && !pathname.startsWith('/app/agency')) {
    const redirectUrl = req.nextUrl.clone();
    redirectUrl.pathname = pathname.replace('/app', '/app/agency');
    return NextResponse.rewrite(redirectUrl);
  }

  // Case 2: B2C user trying to access Agency dashboard
  if (userType === 'user' && pathname.startsWith('/app/agency')) {
    const redirectUrl = req.nextUrl.clone();
    redirectUrl.pathname = '/app/dashboard';
    return NextResponse.redirect(redirectUrl);
  }

  // Case 3: User accessing /app root - redirect based on type
  if (pathname === '/app' || pathname === '/app/') {
    const redirectUrl = req.nextUrl.clone();
    if (userType === 'agency') {
      redirectUrl.pathname = '/app/agency/dashboard';
    } else {
      redirectUrl.pathname = '/app/dashboard';
    }
    return NextResponse.redirect(redirectUrl);
  }

  // =====================================================
  // ROLE-BASED ACCESS CONTROL (Agency)
  // =====================================================
  // Restrict certain agency routes to admins only
  const adminOnlyRoutes = [
    '/app/agency/settings',
    '/app/agency/team',
    '/app/agency/billing',
  ];

  if (userType === 'agency' && adminOnlyRoutes.some((route) => pathname.startsWith(route))) {
    // Fetch user's role in the agency
    const { data: agencyMember } = await supabase
      .from('agency_members')
      .select('role')
      .eq('user_id', session.user.id)
      .single();

    if (agencyMember?.role !== 'admin') {
      // Redirect non-admins to agency dashboard
      const redirectUrl = req.nextUrl.clone();
      redirectUrl.pathname = '/app/agency/dashboard';
      return NextResponse.redirect(redirectUrl);
    }
  }

  // =====================================================
  // INJECT CUSTOM HEADERS (Optional)
  // =====================================================
  // Pass user context to API routes and pages
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('x-user-type', userType);
  if (agencyId) {
    requestHeaders.set('x-agency-id', agencyId);
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

// =====================================================
// MIDDLEWARE CONFIGURATION
// =====================================================
// Apply middleware to all routes except static files and API
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};

// =====================================================
// HELPER TYPES
// =====================================================

export interface UserContext {
  type: 'agency' | 'user';
  userId: string;
  agencyId?: string;
  role?: 'admin' | 'member' | 'viewer';
}
