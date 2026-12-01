import { createRedisConnection } from "@/lib/queue";

const KEY_PREFIX = "itsm-job:daily";
const ONE_DAY_SECONDS = 24 * 60 * 60;

function dailyKey(name: string): string {
	return `${KEY_PREFIX}:${name}:${new Date().toISOString().slice(0, 10)}`;
}

/**
 * Prevents a scheduled job and its HTTP trigger from sending the same daily
 * email twice. Manual `force` runs still send, and claim the key so the later
 * scheduled run skips.
 */
export async function claimDailyRun(
	name: string,
	force = false,
): Promise<boolean> {
	const redis = createRedisConnection();
	try {
		const key = dailyKey(name);
		const value = String(Date.now());
		if (force) {
			await redis.set(key, value, "EX", ONE_DAY_SECONDS);
			return true;
		}
		const result = await redis.set(key, value, "EX", ONE_DAY_SECONDS, "NX");
		return result === "OK";
	} finally {
		await redis.quit();
	}
}
