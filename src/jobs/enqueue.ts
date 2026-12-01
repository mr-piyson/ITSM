import { getJobQueue } from "@/lib/queue";

import { getJobDefinition } from "./definitions";
import type { JobName } from "./job-names";
import type { JobPayload } from "./types";

export async function enqueueJob(name: JobName, payload: JobPayload = {}) {
	const definition = getJobDefinition(name);
	if (!definition) {
		throw new Error(`Unknown job: ${name}`);
	}

	const job = await getJobQueue().add(name, payload, {
		attempts: definition.attempts,
		backoff: { type: "exponential", delay: 5_000 },
		removeOnComplete: { age: 7 * 24 * 60 * 60, count: 1_000 },
		removeOnFail: { age: 30 * 24 * 60 * 60, count: 1_000 },
	});

	return { id: job.id, name };
}
