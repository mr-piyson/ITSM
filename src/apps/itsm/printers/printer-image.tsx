"use client";

import { useEffect, useState, type ReactNode } from "react";

type PrinterImageProps = {
	src: string | null;
	alt: string;
	className: string;
	fallback: ReactNode;
};

export function PrinterImage({
	src,
	alt,
	className,
	fallback,
}: PrinterImageProps) {
	const [broken, setBroken] = useState(false);

	useEffect(() => {
		setBroken(false);
	}, [src]);

	if (!src || broken) {
		return <>{fallback}</>;
	}

	return (
		<img
			src={src}
			alt={alt}
			className={className}
			onError={() => setBroken(true)}
		/>
	);
}
