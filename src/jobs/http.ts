import { NextResponse } from "next/server";

import { checkCronSecret } from "@/lib/cron";

import { enqueueJob } from "./enqueue";
import type { JobName } from "./job-names";

/** Thin compatibility layer: old cron URLs now enqueue BullMQ jobs. */
export async function enqueueFromCronRequest(request: Request, name: JobName) {
	const unauthorized = checkCronSecret(request);
	if (unauthorized) {
		return unauthorized;
	}

	const force = new URL(request.url).searchParams.get("force") === "1";

	try {
		const queued = await enqueueJob(name, { force });
		return NextResponse.json({ ok: true, queued });
	} catch (error) {
		return NextResponse.json(
			{
				ok: false,
				error:
					error instanceof Error ? error.message : "Job queue is unavailable",
			},
			{ status: 503 },
		);
	}
}
