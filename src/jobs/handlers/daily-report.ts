import { runDailyReport } from "@/lib/daily-report-mail";

import { claimDailyRun } from "../idempotency";
import { JOB_NAMES } from "../job-names";
import type { JobPayload, JobResult } from "../types";

export async function runDailyReportJob(payload: JobPayload): Promise<JobResult> {
	if (!(await claimDailyRun(JOB_NAMES.dailyReport, payload.force))) {
		return { ok: true, skipped: "already-run-today" };
	}
	return runDailyReport();
}
