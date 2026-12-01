import { runContractReminderScan } from "@/lib/contract-mail";

import { claimDailyRun } from "../idempotency";
import { JOB_NAMES } from "../job-names";
import type { JobPayload, JobResult } from "../types";

export async function runContractRemindersJob(
	payload: JobPayload,
): Promise<JobResult> {
	if (!(await claimDailyRun(JOB_NAMES.contractReminders, payload.force))) {
		return { ok: true, skipped: "already-run-today" };
	}
	return runContractReminderScan();
}
