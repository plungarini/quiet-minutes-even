import { Card, SectionHeader } from 'even-toolkit/web';
import app from '../../../../app.json';
import type { Controller } from '../../../core/controller';
import { Row } from '../../components/Row';

const HOURS = Array.from({ length: 16 }, (_, i) => i + 7);

export function SettingsView({ controller }: { controller: Controller }) {
	const { settings } = controller.state.data;
	const toggleHour = (hour: number) =>
		controller.updateSettings({
			reminders: settings.reminders.includes(hour) ?
				settings.reminders.filter((h) => h !== hour)
			:	[...settings.reminders, hour].sort((a, b) => a - b),
		});

	return (
		<>
			<section>
				<SectionHeader title="On your glasses" className="mt-0" />
				<Card>
					<div className="text-[13px]">
						<Row label="Reminder hours" hint="A glasses notification just before each.">
							<div className="grid grid-cols-4 gap-2">
								{HOURS.map((hour) => {
									const on = settings.reminders.includes(hour);
									return (
										<button key={hour} type="button" aria-pressed={on} className={on ? 'qm-chip qm-chip--on' : 'qm-chip'} onClick={() => toggleHour(hour)}>
											{String(hour).padStart(2, '0')}:00
										</button>
									);
								})}
							</div>
							{settings.reminders.length === 0 && <p className="text-detail text-text-dim mt-3">Reminders are off.</p>}
							<p className="text-detail text-text-dim mt-3">
								Allow them in Even Realities App &gt; Settings &gt; General &gt; Notifications &gt; Glasses &gt; Sources &gt; Plugins &gt; Quiet
								Minutes.
							</p>
						</Row>
					</div>
					<p className="text-detail text-text-dim mt-3">Add it to your glasses Dashboard for the next minute and your streak.</p>
				</Card>
			</section>
			<p className="text-detail text-text-dim text-center">
				Quiet Minutes {app.version}. A short pause, not medical advice.
			</p>
		</>
	);
}
