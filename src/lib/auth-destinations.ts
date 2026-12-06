/** Where to send the user when no post-login destination was captured. */
export const DEFAULT_LOGIN_DESTINATION = "/itsm";

export const MICROSOFT_NEXT_COOKIE = "microsoft_auth_next";

/**
 * Resolve the post-login destination.
 *
 * Only same-origin absolute paths are accepted, so a crafted `next` value can
 * never turn into an open redirect. The auth page itself is rejected to avoid
 * bouncing back into the login screen.
 */
export function resolveLoginDestination(
	value: string | null | undefined,
	fallback: string = DEFAULT_LOGIN_DESTINATION,
): string {
	if (typeof value !== "string" || !value.startsWith("/")) return fallback;
	// `//host` and `/\host` are protocol-relative URLs, not paths.
	if (value.startsWith("//") || value.includes("\\")) return fallback;
	// Control characters have no business in a redirect target.
	for (let index = 0; index < value.length; index++) {
		if (value.charCodeAt(index) < 0x20) return fallback;
	}
	if (
		value === "/auth" ||
		value.startsWith("/auth?") ||
		value.startsWith("/auth/")
	) {
		return fallback;
	}
	return value;
}
