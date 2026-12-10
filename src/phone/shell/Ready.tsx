import { AppShell, NavHeader } from 'even-toolkit/web';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { App as Runtime } from '../../app';
import { Wordmark } from '../components/Logo';
import { GamesView } from '../screens/games/GamesView';
import { SettingsView } from '../screens/settings/SettingsView';
import { TodayView } from '../screens/today/TodayView';
import { BottomNav } from './BottomNav';
import { TABS } from './tabs';

export function Ready({ controller }: Runtime) {
	const [tab, setTab] = useState('today');
	useSyncExternalStore(controller.subscribe, controller.getVersion);
	// The tabs share the shell's scroll box, so each one has to start at the top.
	const main = useRef<HTMLElement>(null);
	useEffect(() => {
		// Braces matter: scrollTo returns a promise in newer browsers.
		main.current?.parentElement?.scrollTo(0, 0);
	}, [tab]);
	// A minute or heads-up that starts while you are elsewhere has to be seen.
	const { screen, minute, headsUp } = controller.state;
	const liveStart = screen === 'minute' ? `m${minute?.startsAt}` : screen === 'headsup' ? `h${headsUp?.startsAt}` : null;
	useEffect(() => {
		if (liveStart) setTab('today');
	}, [liveStart]);
	return (
		<AppShell
			className="max-w-md mx-auto"
			header={
				<div className="bg-surface rounded-b-[6px] pt-[max(16px,env(safe-area-inset-top,0px)+8px)]">
					<NavHeader
						title={
							tab === 'today' ?
								<h1 className="flex items-center justify-center text-text" aria-label="Quiet Minutes">
									<Wordmark height={26} />
								</h1>
							:	TABS.find((t) => t.id === tab)!.title
						}
					/>
				</div>
			}
			footer={
				<BottomNav
					activeId={tab}
					onNavigate={(id) => {
						// A result stays on the phone until another minute, another tab or a dismissal.
						if (id !== tab) controller.dismissPhoneResult();
						setTab(id);
					}}
				/>
			}
		>
			<main ref={main} className="flex flex-col gap-3 px-3 pt-3 pb-8">
				{tab === 'today' && <TodayView controller={controller} />}
				{tab === 'games' && <GamesView controller={controller} onStarted={() => setTab('today')} />}
				{tab === 'settings' && <SettingsView controller={controller} />}
			</main>
		</AppShell>
	);
}
