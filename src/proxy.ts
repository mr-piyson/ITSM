import { type NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "session_token";

export function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;
	const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
	const isAuthPage = pathname === "/auth";
	// MES reports are public for now — every /mes route bypasses the login gate.
	const isPublicMesPage = pathname === "/mes" || pathname.startsWith("/mes/");

	if (!sessionToken && !isAuthPage && !isPublicMesPage) {
		return NextResponse.redirect(new URL("/auth", request.url));
	}

	if (sessionToken && isAuthPage) {
		return NextResponse.redirect(new URL("/itsm", request.url));
	}

	return NextResponse.next();
}

export const config = {
	matcher: ["/auth", "/itsm/:path*", "/mes/:path*"],
};
