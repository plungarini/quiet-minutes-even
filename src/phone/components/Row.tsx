import type { ReactNode } from 'react';

/** One settings row: label and hint on the left, a control on the right, anything wider underneath. */
export function Row({ label, hint, control, children }: { label: string; hint?: ReactNode; control?: ReactNode; children?: ReactNode }) {
	return (
		<div className="py-4">
			{/* With a control, the whole row is one label, so a tap anywhere on it flips the switch. */}
			{control ?
				<label className="flex cursor-pointer items-start justify-between gap-3">
					<span className="flex min-w-0 flex-col gap-2">
						<span className="text-normal-title text-text">{label}</span>
						{hint && <span className="text-detail text-text-dim">{hint}</span>}
					</span>
					<span className="flex shrink-0 py-1">{control}</span>
				</label>
			:	<div className="flex min-w-0 flex-col gap-2">
					<span className="text-normal-title text-text">{label}</span>
					{hint && <span className="text-detail text-text-dim">{hint}</span>}
				</div>
			}
			{children && <div className="mt-3">{children}</div>}
		</div>
	);
}
