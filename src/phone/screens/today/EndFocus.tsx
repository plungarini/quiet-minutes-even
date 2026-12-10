import { Button } from 'even-toolkit/web';
import { useState } from 'react';
import type { Controller } from '../../../core/controller';

/** Ending a focus block asks once, inline. */
export function EndFocus({ controller }: { controller: Controller }) {
	const [asking, setAsking] = useState(false);
	if (!asking)
		return (
			<Button variant="secondary" className="qm-secondary w-full mt-3" onClick={() => setAsking(true)}>
				End focus
			</Button>
		);
	return (
		<div className="mt-3" role="group" aria-label="End focus?">
			<p className="qm-dim text-center">End focus?</p>
			<div className="flex gap-2 mt-2">
				<Button variant="secondary" className="qm-secondary flex-1" onClick={() => controller.endFocus()}>
					Yes
				</Button>
				<Button variant="secondary" className="qm-secondary flex-1" autoFocus onClick={() => setAsking(false)}>
					No
				</Button>
			</div>
		</div>
	);
}
