import { runBookingsOverdueJob } from "./handlers/bookings-overdue";
import { runContractRemindersJob } from "./handlers/contract-reminders";
import { runDccConnectivityJob } from "./handlers/dcc-connectivity";
import { runDailyReportJob } from "./handlers/daily-report";
import { runServersMaintenanceJob } from "./handlers/servers-maintenance";
import { runTapesExpirationJob } from "./handlers/tapes-expiration";
import { JOB_NAMES, type JobName } from "./job-names";
import type { JobPayload, JobResult } from "./types";

export type JobDefinition = {
	name: JobName;
	/** Cron pattern for daily jobs. Adjust to match the old external crontab. */
	pattern?: string;
	/** Millisecond interval for high-frequency jobs. */
	every?: number;
	attempts: number;
	handler: (payload: JobPayload) => Promise<JobResult>;
};

export const JOB_DEFINITIONS: JobDefinition[] = [
	{
		name: JOB_NAMES.dailyReport,
		pattern: "0 7 * * *",
		attempts: 2,
		handler: runDailyReportJob,
	},
	{
		name: JOB_NAMES.contractReminders,
		pattern: "30 7 * * *",
		attempts: 2,
		handler: runContractRemindersJob,
	},
	{
		name: JOB_NAMES.bookingsOverdue,
		pattern: "0 8 * * *",
		attempts: 2,
		handler: runBookingsOverdueJob,
	},
	{
		name: JOB_NAMES.serversMaintenance,
		pattern: "0 9 * * *",
		attempts: 2,
		handler: runServersMaintenanceJob,
	},
	{
		name: JOB_NAMES.tapesExpiration,
		pattern: "30 9 * * *",
		attempts: 2,
		handler: runTapesExpirationJob,
	},
	{
		name: JOB_NAMES.dccConnectivity,
		every: 15_000,
		attempts: 1,
		handler: runDccConnectivityJob,
	},
];

const definitionsByName = new Map<JobName, JobDefinition>(
	JOB_DEFINITIONS.map((definition) => [definition.name, definition]),
);

export function getJobDefinition(name: string): JobDefinition | undefined {
	return definitionsByName.get(name as JobName);
}
