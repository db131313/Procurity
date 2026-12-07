import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE = "pc_session";

/**
 * Auth gate for the authenticated app + cheap logged-in redirect from IQ home.
 * No database calls — cookie presence only.
 */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  // Logged-in visitors skip the public IQ teaser.
  if (path === "/iq" && hasSession) {
    return NextResponse.redirect(new URL("/app/map", request.nextUrl.origin));
  }

  if (!path.startsWith("/app")) {
    return NextResponse.next();
  }

  if (!hasSession) {
    const login = new URL("/login", request.nextUrl.origin);
    const next =
      path + (request.nextUrl.search ? request.nextUrl.search : "");
    login.searchParams.set("next", next);
    return NextResponse.redirect(login);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", path);
  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ["/iq", "/app/:path*"],
};
