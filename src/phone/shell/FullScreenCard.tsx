import { Card } from 'even-toolkit/web';
import type { ReactNode } from 'react';

export function FullScreenCard({ children }: { children: ReactNode }) {
	return (
		<main className="mx-auto flex h-dvh max-w-md items-center px-4 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
			<Card className="flex w-full flex-col items-center gap-3 py-8 text-center">{children}</Card>
		</main>
	);
}
