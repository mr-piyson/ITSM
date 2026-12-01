import { Queue } from "bullmq";
import IORedis from "ioredis";

import { env } from "@/lib/env";

export const JOB_QUEUE_NAME = "itsm-jobs";

/** BullMQ workers need a Redis client that allows blocking commands. */
export function createRedisConnection(): IORedis {
	return new IORedis(env.REDIS_URL, {
		maxRetriesPerRequest: null,
	});
}

let jobQueue: Queue | null = null;

/** Lazy so importing a route never opens Redis during builds. */
export function getJobQueue(): Queue {
	if (!jobQueue) {
		jobQueue = new Queue(JOB_QUEUE_NAME, {
			connection: createRedisConnection(),
		});
	}
	return jobQueue;
}
