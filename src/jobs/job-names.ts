export const JOB_NAMES = {
	dailyReport: "daily-report",
	contractReminders: "contract-reminders",
	bookingsOverdue: "bookings-overdue",
	serversMaintenance: "servers-maintenance",
	tapesExpiration: "tapes-expiration",
	dccConnectivity: "dcc-connectivity",
} as const;

export type JobName = (typeof JOB_NAMES)[keyof typeof JOB_NAMES];

const names = new Set<string>(Object.values(JOB_NAMES));

export function isJobName(value: string): value is JobName {
	return names.has(value);
}
