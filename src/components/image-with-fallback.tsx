"use client";

import { useEffect, useState, type ImgHTMLAttributes, type ReactNode } from "react";

// Remember broken URLs so virtualized/remounted images don't retry 404s on scroll.
const failedSrcs = new Set<string>();

type ImageWithFallbackProps = Omit<
	ImgHTMLAttributes<HTMLImageElement>,
	"src"
> & {
	src: string | null | undefined;
	fallback: ReactNode;
};

export function ImageWithFallback({
	src,
	alt,
	fallback,
	...props
}: ImageWithFallbackProps) {
	const [broken, setBroken] = useState(() => Boolean(src && failedSrcs.has(src)));

	useEffect(() => {
		setBroken(Boolean(src && failedSrcs.has(src)));
	}, [src]);

	if (!src || broken) {
		return <>{fallback}</>;
	}

	return (
		<img
			src={src}
			alt={alt ?? ""}
			onError={() => {
				if (src) failedSrcs.add(src);
				setBroken(true);
			}}
			{...props}
		/>
	);
}
