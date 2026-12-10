import { Button, Card, Toast } from 'even-toolkit/web';
import { useEffect, useRef, useState } from 'react';
import { resultCountText } from '../../../../server/shared/copy';
import { dayKey } from '../../../../server/shared/time';
import type { Controller, Result } from '../../../core/controller';
import { copyText, shareText } from '../../lib/share';

const TOAST_MS = 3_000;

export function ResultCard({ result, controller }: { result: Result; controller: Controller }) {
	// An object, so copying again restarts the timer even when the message is the same.
	const [toast, setToast] = useState<{ message: string } | null>(null);
	const status = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!toast) return;
		status.current?.scrollIntoView({ block: 'nearest' });
		const timer = setTimeout(() => setToast(null), TOAST_MS);
		return () => clearTimeout(timer);
	}, [toast]);
	const entry = controller.state.data.log.at(-1);
	// Only today's minute is worth sharing.
	const text =
		entry && dayKey(entry.at, controller.tz()) === dayKey(controller.now(), controller.tz()) ?
			shareText(entry, controller.streak(), controller.tz())
		:	null;
	return (
		<Card className="qm-result" role="status">
			<button type="button" className="qm-dismiss" aria-label="Dismiss result" onClick={() => controller.dismissPhoneResult()}>
				×
			</button>
			<h2 className="qm-result__title">{result.counted ? 'Minute complete' : 'Joined too late to count'}</h2>
			<p className="qm-result__summary">{result.summary}</p>
			{/* The offline wording says the minute still counts, which would contradict the heading. */}
			{(result.counted || result.n !== null) && <p className="qm-dim">{result.shared ? resultCountText(result.n) : 'A minute just for you'}</p>}
			{text && (
				<>
					<p className="qm-share">{text}</p>
					<Button
						variant="secondary"
						className="qm-secondary w-full mt-3"
						onClick={async () => {
							const ok = await copyText(text);
							setToast({ message: ok ? 'Copied' : 'Press and hold the text above to copy it' });
						}}
					>
						Copy to share
					</Button>
					{/* In the card, not floating, so it never covers what is below. */}
					<div ref={status} role="status" className="scroll-mb-4">
						{toast && <Toast message={toast.message} className="mt-2 bg-surface-light shadow-none" />}
					</div>
				</>
			)}
		</Card>
	);
}
