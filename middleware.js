// middleware.js (placed in project root alongside package.json)
import { NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";

export async function middleware(request) {
  const token = request.cookies.get("auth_token")?.value;
  const user = token ? await verifyToken(token) : null;
  const { pathname } = request.nextUrl;

  // 1. Authentication Check: Must be logged in to view /dashboard or /admin
  if (!user && (pathname.startsWith("/dashboard"))) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // 2. Authorization Check: Only 'admin' role can access /admin
  if (pathname.startsWith("/dashboard") && user?.role !== "admin") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};