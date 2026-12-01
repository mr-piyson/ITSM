import { enqueueFromCronRequest } from "@/jobs/http";
import { JOB_NAMES } from "@/jobs/job-names";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
	return enqueueFromCronRequest(request, JOB_NAMES.serversMaintenance);
}
