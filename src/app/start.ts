/** Wires storage, network and the glasses to one controller shared with the phone UI. */
import type { CompletedMinute } from '../../server/shared/protocol';
import { Controller } from '../core/controller';
import { STORAGE_KEY, parseData, readSaved, type SavedData } from '../core/data';
import { connectGlasses, setMotion } from '../glasses';
import { Outbox, fetchClockOffset, fetchTotals } from '../net/api';
import { API_URL } from '../net/config';
import { Room } from '../net/room';
import { findBridge, storageFor } from './bridge';
import { watchInDev } from './dev-log';
import { devParams } from './dev-params';
import { createWidgetMirror } from './widget-mirror';

const TICK_MS = 250;
const SYNC_MS = 10 * 60_000;
const CLOCK_WAIT_MS = 2_000;
const TOTALS_RECHECK_MS = 65_000;

export interface App {
	controller: Controller;
	/** False when opened in a plain browser. */
	onGlasses: boolean;
}

export async function startApp(): Promise<App> {
	const dev = devParams();
	const apiUrl = import.meta.env.DEV && dev.offline ? 'http://127.0.0.1:3999' : API_URL;
	const bridge = await findBridge().catch(() => null);
	const storage = storageFor(bridge);
	if (dev.reset) await storage.set(STORAGE_KEY, '');
	const stored = await readSaved(storage);
	const data = parseData(stored);

	let offset = dev.shift ?? 0;
	const now = () => Date.now() + offset;
	const tz = () => -new Date(now()).getTimezoneOffset();

	const minutes = new Outbox<CompletedMinute>('qm.minutes', `${apiUrl}/minutes`, data.uid, storage);
	await minutes.load().catch(() => {});

	let controller: Controller;

	const mirrorForWidget = createWidgetMirror(storage, tz);
	const save = (saved: SavedData) => {
		// Never write over data we could not read.
		if (stored === null) return;
		void storage.set(STORAGE_KEY, JSON.stringify(saved));
		mirrorForWidget(saved);
	};

	const refreshTotals = async () => controller.setTotals(await fetchTotals(apiUrl));
	const exit = () => {
		void bridge?.shutDownPageContainer(1);
	};

	controller = new Controller(
		data,
		{
			now,
			tz,
			room: new Room(apiUrl),
			save,
			report: (minute) => {
				minutes.push(minute);
				// The server rejects minutes that have not finished, so this is safe to send at once.
				void minutes.flush().then(refreshTotals);
				// The server caches totals for 60 s, so look again once the cache has turned over.
				setTimeout(() => void refreshTotals(), TOTALS_RECHECK_MS);
			},
			motion: (on) => bridge && setMotion(bridge, on),
			exit,
		},
		dev.game,
	);

	if (import.meta.env.DEV) watchInDev(controller, dev, now);

	const syncClock = async () => {
		if (dev.shift !== null) return;
		const before = offset;
		offset = (await fetchClockOffset(apiUrl)) ?? offset;
		// A corrected clock may move us into or out of a minute: look again at once.
		if (offset !== before && controller) controller.tick();
	};
	const retryNetwork = async () => {
		await minutes.flush();
		await refreshTotals();
	};
	const sync = async () => {
		await syncClock();
		await retryNetwork();
	};

	let lastSync = 0;
	const foreground = () => {
		// The menu overlay also reports foreground, so do not hit the network each time.
		if (Date.now() - lastSync > 30_000) {
			lastSync = Date.now();
			void sync();
		} else if (controller.state.totalsStatus !== 'ready') void retryNetwork();
		else void minutes.flush();
		controller.resume();
	};
	const leaving = () => {
		save(controller.state.data);
	};

	save(data);
	lastSync = Date.now();
	// The first tick must not run on an unsynced clock: a fast phone would start the minute early and stick at "60 s".
	const firstSync = syncClock();
	void firstSync.then(retryNetwork);
	await Promise.race([firstSync, new Promise((resolve) => setTimeout(resolve, CLOCK_WAIT_MS))]);

	if (bridge) connectGlasses(bridge, controller, { onForeground: foreground, onExit: leaving });
	controller.tick();
	setInterval(() => controller.tick(), TICK_MS);
	setInterval(() => void sync(), SYNC_MS);
	window.addEventListener('online', () => {
		lastSync = Date.now();
		void sync();
	});
	document.addEventListener('visibilitychange', () => (document.visibilityState === 'visible' ? foreground() : leaving()));

	console.log('[qm] started', { onGlasses: !!bridge });
	return { controller, onGlasses: !!bridge };
}
