import { AuthPage } from "@/apps/itsm/auth/auth-page";

export default async function Page({
	searchParams,
}: {
	searchParams: Promise<{ next?: string }>;
}) {
	const { next } = await searchParams;

	return <AuthPage next={next} />;
}
