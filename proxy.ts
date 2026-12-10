import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";

/**
 * Optimistic check only: sends visitors without a session cookie to /login.
 * Pages and Server Actions still validate the session themselves.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const loginUrl = new URL("/login", request.url);
  const { pathname, search } = request.nextUrl;
  if (pathname !== "/") loginUrl.searchParams.set("next", pathname + search);
  return NextResponse.redirect(loginUrl);
}

// Public assets (icons, manifest, the email logo) skip the check: browsers, search engines
// and mail clients fetch them without a session.
export const config = {
  matcher: [
    "/((?!login|forgot-password|reset-password|api/health|_next/static|_next/image|manifest\\.webmanifest|.*\\.(?:ico|png|jpg|jpeg|webp|svg)$).*)",
  ],
};
