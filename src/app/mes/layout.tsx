import { Suspense } from "react";

import { MesShell } from "@/apps/mes/shell/mes-shell";

type MesLayoutProps = {
	children?: React.ReactNode;
};

export default function MesLayout(props: MesLayoutProps) {
	return (
		<MesShell>
			<Suspense>{props.children}</Suspense>
		</MesShell>
	);
}
