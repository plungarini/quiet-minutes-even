import { Button } from 'even-toolkit/web';
import { useRef, useState } from 'react';
import type { Controller } from '../../../core/controller';

/** Press and release, by finger, mouse, Space or Enter. */
export function HoldButton({ controller }: { controller: Controller }) {
	const [held, setHeld] = useState(false);
	// A ref, so key repeat or two inputs at once still send one start and one end.
	const down = useRef(false);
	const press = (next: boolean) => {
		if (down.current === next) return;
		down.current = next;
		setHeld(next);
		controller.input(next ? 'holdStart' : 'holdEnd');
	};
	const isHoldKey = (key: string) => key === ' ' || key === 'Enter';
	return (
		<Button
			className="qm-hold flex-1 select-none touch-none"
			data-held={held || undefined}
			onPointerDown={(e) => {
				if (e.button !== 0) return;
				e.currentTarget.setPointerCapture(e.pointerId);
				press(true);
			}}
			// Fires once however the press ends: lifted, or cancelled by the system.
			onLostPointerCapture={() => press(false)}
			onKeyDown={(e) => {
				if (!isHoldKey(e.key)) return;
				e.preventDefault();
				if (!e.repeat) press(true);
			}}
			onKeyUp={(e) => {
				if (!isHoldKey(e.key)) return;
				e.preventDefault();
				press(false);
			}}
			onBlur={() => press(false)}
			onContextMenu={(e) => e.preventDefault()}
		>
			{held ? 'Holding' : 'Hold'}
		</Button>
	);
}
