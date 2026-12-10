import { Button } from 'even-toolkit/web';
import { useEffect, useState } from 'react';
import type { App as Runtime } from '../../app';
import { Mark } from '../components/Logo';
import { FullScreenCard } from './FullScreenCard';
import { Ready } from './Ready';

export default function App({ start }: { start: Promise<Runtime> }) {
	const [runtime, setRuntime] = useState<Runtime | null>(null);
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		start.then(setRuntime, (error) => {
			console.error('[qm] startup failed', error);
			setFailed(true);
		});
	}, [start]);

	if (runtime) return <Ready {...runtime} />;
	if (failed)
		return (
			<FullScreenCard>
				<h1 className="qm-title">Quiet Minutes could not start</h1>
				{/* A reload, so the glasses never get a second page from a second start. */}
				<Button className="w-full" onClick={() => window.location.reload()}>
					Try again
				</Button>
			</FullScreenCard>
		);
	return (
		<FullScreenCard>
			<Mark size={56} />
			<div className="qm-spinner" aria-hidden="true" />
			<p className="qm-dim">Getting your minute ready…</p>
		</FullScreenCard>
	);
}
