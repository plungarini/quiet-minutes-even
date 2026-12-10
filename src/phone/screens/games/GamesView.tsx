import { Button, Card, SettingsGroup, Toggle } from 'even-toolkit/web';
import type { Controller } from '../../../core/controller';
import { GAMES } from '../../../games';
import { Row } from '../../components/Row';

export function GamesView({ controller, onStarted }: { controller: Controller; onStarted(): void }) {
	const disabled = controller.state.data.settings.disabledGames;
	const { screen } = controller.state;
	const playing = screen === 'minute' || screen === 'headsup';
	const enabledCount = controller.enabledGames().length;
	return (
		<section>
			<Card>
				<SettingsGroup className="text-[13px]" label="Switch off any you would rather skip.">
					{GAMES.map((game) => {
						const on = !disabled.includes(game.id);
						const locked = on && enabledCount === 1;
						return (
							<Row
								key={game.id}
								label={game.name}
								hint={game.about}
								control={
									<Toggle
										checked={on}
										disabled={locked}
										onChange={(next) =>
											controller.updateSettings({
												disabledGames: next ? disabled.filter((id) => id !== game.id) : [...disabled, game.id],
											})
										}
									/>
								}
							>
								<div className="flex items-center justify-between gap-3">
									<Button
										variant="secondary"
										size="sm"
										className="qm-secondary shrink-0"
										disabled={!on || playing}
										onClick={() => {
											controller.takeMinute(game.id);
											onStarted();
										}}
									>
										Play
									</Button>
									{locked ?
										<span className="text-detail text-text-dim text-right">At least one game stays on</span>
									: on && playing ?
										<span className="text-detail text-text-dim text-right">Finish this minute first</span>
									:	null}
								</div>
							</Row>
						);
					})}
				</SettingsGroup>
			</Card>
		</section>
	);
}
