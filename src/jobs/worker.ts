import { Queue, Worker } from "bullmq";
import type IORedis from "ioredis";

import { createRedisConnection, JOB_QUEUE_NAME } from "@/lib/queue";

import { JOB_DEFINITIONS, getJobDefinition } from "./definitions";
import type { JobPayload } from "./types";

async function main() {
	const connections: IORedis[] = [];
	const connect = () => {
		const connection = createRedisConnection();
		connections.push(connection);
		return connection;
	};

	const schedulerQueue = new Queue(JOB_QUEUE_NAME, { connection: connect() });

	for (const definition of JOB_DEFINITIONS) {
		const data: JobPayload = { scheduled: true };
		if (definition.pattern) {
			await schedulerQueue.upsertJobScheduler(
				definition.name,
				{ pattern: definition.pattern },
				{ name: definition.name, data },
			);
		} else if (definition.every) {
			await schedulerQueue.upsertJobScheduler(
				definition.name,
				{ every: definition.every },
				{ name: definition.name, data },
			);
		}
	}

	const worker = new Worker<JobPayload, unknown, string>(
		JOB_QUEUE_NAME,
		async (job) => {
			const definition = getJobDefinition(job.name);
			if (!definition) {
				throw new Error(`No handler registered for job "${job.name}"`);
			}
			console.log(`[jobs] processing ${job.name} (${job.id ?? "?"})`);
			return definition.handler(job.data ?? {});
		},
		{ connection: connect(), concurrency: 2 },
	);

	worker.on("completed", (job) => {
		console.log(`[jobs] completed ${job.name} (${job.id ?? "?"})`);
	});
	worker.on("failed", (job, error) => {
		console.error(
			`[jobs] failed ${job?.name ?? "?"} (${job?.id ?? "?"}):`,
			error.message,
		);
	});
	worker.on("error", (error) => {
		console.error("[jobs] worker error:", error.message);
	});

	console.log(
		`[jobs] worker started with ${JOB_DEFINITIONS.length} registered jobs`,
	);

	let shuttingDown = false;
	const shutdown = async (signal: string) => {
		if (shuttingDown) return;
		shuttingDown = true;
		console.log(`[jobs] ${signal} received; shutting down`);
		await worker.close();
		await schedulerQueue.close();
		await Promise.all(
			connections.map((connection) =>
				connection.quit().catch(() => undefined),
			),
		);
		process.exit(0);
	};

	process.on("SIGTERM", () => void shutdown("SIGTERM"));
	process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((error) => {
	console.error("[jobs] failed to start:", error);
	process.exit(1);
});
