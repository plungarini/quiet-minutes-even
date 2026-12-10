import { Button, Card } from 'even-toolkit/web';
import { liveCountText } from '../../../../server/shared/copy';
import type { Controller } from '../../../core/controller';
import { gameById } from '../../../games';
import { buildView } from '../../../glasses';
import { HoldButton } from './HoldButton';

/** The glasses text, shown on the phone while a minute is on, so it works without glasses too. */
export function Live({ controller }: { controller: Controller }) {
	const view = buildView(controller);
	const { screen, minute, headsUp } = controller.state;
	const game = gameById(minute?.gameId ?? headsUp?.gameId ?? '');
	// A running minute keeps the game's own spacing: trimming would lose the Stillness dot's offset.
	const running = screen === 'minute' && minute ? minute : null;
	const frame = running?.game.frame(Math.max(0, controller.now() - running.startsAt));
	const body = frame ? frame.lines : view.body.split('\n').map((line) => line.trim());
	// A game that hides the clock must not have the seconds given away here either.
	const header =
		running && frame?.hideClock ?
			running.shared ?
				liveCountText(controller.roomCount())
			:	'your minute'
		: screen === 'headsup' ? 'shared minute'
		:	view.header.replace(/\s{2,}/g, ' · ');
	const controls = running ? (running.game.controls?.() ?? game.controls) : '';
	return (
		<Card className="qm-live">
			<p className="qm-live__header">{header}</p>
			<div className="qm-live__body" aria-live="polite">
				{body.map((line, i) => (
					<p key={i} style={running ? { whiteSpace: 'pre' } : undefined}>
						{line || '\u00a0'}
					</p>
				))}
			</div>
			{screen === 'minute' && controls && <p className="qm-dim text-center">{controls}</p>}
			<div className="flex gap-2 mt-3">
				{screen === 'headsup' && controller.canChangeGame() && (
					<Button variant="secondary" className="qm-secondary flex-1" onClick={() => controller.changeGame()}>
						Switch
					</Button>
				)}
				{screen === 'minute' && game.usesTap && !/nothing to tap/i.test(controls) && (
					<Button className="qm-tap flex-1" disabled={frame?.tapIdle} onClick={() => controller.input('tap')}>
						Tap
					</Button>
				)}
				{screen === 'minute' && game.usesHold && <HoldButton controller={controller} />}
				<Button variant="secondary" className="qm-secondary flex-1" onClick={() => controller.back()}>
					{screen === 'minute' ? 'Leave' : 'Skip'}
				</Button>
			</div>
		</Card>
	);
}
