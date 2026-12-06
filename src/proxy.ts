import { type NextRequest, NextResponse } from "next/server";

import { resolveLoginDestination } from "@/lib/auth-destinations";

const SESSION_COOKIE_NAME = "session_token";

export function proxy(request: NextRequest) {
	const { pathname, search } = request.nextUrl;
	const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
	const isAuthPage = pathname === "/auth";
	// MES reports are public for now — every /mes route bypasses the login gate.
	const isPublicMesPage = pathname === "/mes" || pathname.startsWith("/mes/");

	if (!sessionToken && !isAuthPage && !isPublicMesPage) {
		const authUrl = new URL("/auth", request.url);
		// Remember where the user was headed so sign-in can send them back.
		authUrl.searchParams.set("next", `${pathname}${search}`);
		return NextResponse.redirect(authUrl);
	}

	if (sessionToken && isAuthPage) {
		const next = resolveLoginDestination(
			request.nextUrl.searchParams.get("next"),
		);
		return NextResponse.redirect(new URL(next, request.url));
	}

	return NextResponse.next();
}

export const config = {
	matcher: ["/auth", "/itsm/:path*", "/mes/:path*"],
};
