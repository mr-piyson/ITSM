import { randomUUID } from "node:crypto";

import { createRedisConnection } from "@/lib/queue";

/** Redis lock so overlapping worker processes cannot run the same job twice. */
export async function withRedisLock<T>(
	name: string,
	ttlSeconds: number,
	fn: () => Promise<T>,
): Promise<T | null> {
	const redis = createRedisConnection();
	const key = `itsm-job:lock:${name}`;
	const token = randomUUID();

	try {
		const acquired = await redis.set(key, token, "EX", ttlSeconds, "NX");
		if (acquired !== "OK") {
			return null;
		}
		try {
			return await fn();
		} finally {
			await redis
				.eval(
					`if redis.call("get", KEYS[1]) == ARGV[1] then
						return redis.call("del", KEYS[1])
					else
						return 0
					end`,
					1,
					key,
					token,
				)
				.catch(() => undefined);
		}
	} finally {
		await redis.quit();
	}
}
