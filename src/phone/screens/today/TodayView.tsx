import { Button, Card, StatGrid } from 'even-toolkit/web';
import { communityText, plural } from '../../../../server/shared/copy';
import { MINUTE_MS, clockText, nextSlotStart } from '../../../../server/shared/time';
import { FOCUS_MINUTES, type Controller } from '../../../core/controller';
import { EndFocus } from './EndFocus';
import { Live } from './Live';
import { ResultCard } from './ResultCard';

/** Within this long of the hour, taking a minute joins the shared one (see the controller). */
const JOIN_SHARED_MS = 2 * MINUTE_MS;

export function TodayView({ controller }: { controller: Controller }) {
	const { state } = controller;
	const { screen, data, totals, focusDone, totalsStatus } = state;
	const now = controller.now();
	const next = nextSlotStart(now);
	const busy = screen === 'minute' || screen === 'headsup';
	const focus = data.focus && !focusDone ? data.focus : null;
	const left = focus ? Math.max(0, Math.ceil((focus.endsAt - now) / 1000)) : 0;
	const minute = screen === 'minute' ? state.minute : null;
	// A ticking focus countdown would also let you count seconds.
	const hideSeconds = !!minute?.game.frame(Math.max(0, now - minute.startsAt)).hideClock;
	const joinsShared = next - now <= JOIN_SHARED_MS;

	return (
		<>
			{!busy && state.phoneResult && <ResultCard result={state.phoneResult} controller={controller} />}

			{busy ?
				<Live controller={controller} />
			:	<>
					{focusDone && (
						<Card>
							<h2 className="qm-title">Focus done</h2>
							<Button className="w-full mt-3" onClick={() => controller.takeMinute()}>
								Take your minute
							</Button>
						</Card>
					)}
					<Card>
						<p className="qm-dim">Next shared minute</p>
						<p className="qm-hero">{clockText(next, controller.tz())}</p>
						<p className="qm-dim">in {plural(Math.max(1, Math.ceil((next - now) / 60_000)), 'minute')}</p>
						<p className="qm-dim">Everyone takes a minute together.</p>
						<Button variant={focusDone ? 'secondary' : undefined} className={focusDone ? 'qm-secondary w-full mt-4' : 'w-full mt-4'} onClick={() => controller.takeMinute()}>
							{joinsShared ? `Join the ${clockText(next, controller.tz())} shared minute` : 'Take a minute'}
						</Button>
					</Card>

					<StatGrid
						stats={[
							{ label: 'Day streak', value: controller.streak() },
							{ label: 'Today', value: controller.minutesOn(1) },
							{ label: 'This week', value: controller.minutesOn(7) },
						]}
					/>

					<Card>
						<h2 className="qm-title">Focus</h2>
						{focus ?
							<>
								<p className="qm-stat">
									{hideSeconds ? `${Math.ceil(left / 60)} min left` : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}
								</p>
								<p className="qm-dim">Shared minutes stay quiet until you are done.</p>
								<EndFocus controller={controller} />
							</>
						:	<>
								{!focusDone && <p className="qm-dim">Work first, then take your minute.</p>}
								<div className="flex gap-2 mt-3">
									{FOCUS_MINUTES.map((m) => (
										<Button key={m} variant="secondary" className="qm-secondary flex-1" onClick={() => controller.startFocus(m)}>
											{m} min
										</Button>
									))}
								</div>
							</>
						}
					</Card>

					{!state.phoneResult && totalsStatus === 'ready' && totals && <p className="qm-dim text-center">Everyone, last 24 hours: {communityText(totals)}</p>}
				</>
			}
		</>
	);
}
