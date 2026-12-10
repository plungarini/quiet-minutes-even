// Drives the Even Hub simulator through every screen and saves glasses frames.
// Needs `npm run server` and a Vite dev server running.
// Usage: node scripts/sim-audit.mjs <scenario…> [--url http://127.0.0.1:5173] [--out .docs/reports/screens] [--games a,b,c]
// `verify` checks each step against the page the app reports; --parts picks some of it (names in VERIFY below).
// All of it takes about 25 minutes: the result pages need a real minute each.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { inflateSync } from 'node:zlib';

const args = process.argv.slice(2);
const option = (name, fallback) => {
	const i = args.indexOf(`--${name}`);
	return i >= 0 ? args.splice(i, 2)[1] : fallback;
};
const base = option('url', 'http://127.0.0.1:5173');
const out = option('out', '.docs/reports/screens');
const only = option('games', '');
const onlyParts = option('parts', '');
const require = createRequire(import.meta.url);
const binary = require.resolve(`@evenrealities/sim-${process.platform}-${process.arch}/bin/evenhub-simulator${process.platform === 'win32' ? '.exe' : ''}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GAMES = ['breathe', 'far-gaze', 'stretch', 'five-senses', 'stillness', 'time-sense'];

const MENUS = {
	idle: ['take', 'gestures', 'home', 'focus', 'stats', 'close'],
	focusing: ['end', 'take', 'gestures', 'home', 'focus', 'stats', 'close'],
	headsup: ['change', 'skip', 'gestures', 'home', 'focus', 'stats', 'close'],
	minute: ['leave', 'gestures', 'home', 'focus', 'stats', 'close'],
};

/** True when a glasses screenshot has nothing lit: it is RGBA and every alpha byte is zero. */
function isBlank(png) {
	const data = [];
	for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
		if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
	}
	const raw = inflateSync(Buffer.concat(data));
	const row = raw.length / png.readUInt32BE(20); // one filter byte, then the pixels
	return raw.every((byte, i) => (i % row) % 4 !== 0 || i % row === 0 || byte === 0);
}

let nextPort = 9800;
const problems = [];

async function withSim(name, query, run) {
	const port = nextPort++;
	const child = spawn(binary, [`${base}/?${query}`, '--automation-port', String(port)], { stdio: 'ignore' });
	const api = `http://127.0.0.1:${port}/api`;
	const logs = [];
	let seen = 0;
	const readLogs = async () => {
		const { entries } = await (await fetch(`${api}/console?since_id=${seen}`)).json();
		for (const e of entries) {
			seen = Math.max(seen, e.id);
			logs.push(e);
		}
		return logs;
	};
	const sim = {
		async input(action, wait = 700) {
			await fetch(`${api}/input`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
			await sleep(wait);
		},
		async shot(label, kind = 'glasses') {
			const png = Buffer.from(await (await fetch(`${api}/screenshot/${kind}`)).arrayBuffer());
			await writeFile(path.join(out, `${name}-${label}.png`), png);
			return png;
		},
		sleep,
	};
	// "Gestures" sits `downs` rows into the contextual menu.
	sim.gestures = async (downs) => {
		await sim.input('context_menu', 1_500);
		for (let i = 0; i < downs; i++) await sim.input('down');
		await sim.input('click', 1_500);
	};
	// The page the app last reported (see the DEV log in src/app/dev-log.ts).
	sim.expect = async (label, page) => {
		const last = (await readLogs()).findLast((e) => e.message.includes('[qm] page '));
		const got = last?.message.split('[qm] page ')[1] ?? 'nothing';
		if (!got.startsWith(page)) problems.push(`${name} ${label}: expected "${page}", got "${got}"`);
		await sim.shot(label);
	};
	sim.menu = async (kind, item) => {
		const index = MENUS[kind].indexOf(item);
		if (index < 0) throw new Error(`no ${item} in the ${kind} menu`);
		await sim.input('context_menu', 1_500);
		for (let i = 0; i < index; i++) await sim.input('down', 500);
		await sim.input('click', 1_500);
	};
	// Close and a double tap on home ask the host to close. The simulator does it at once, with no
	// dialog, and the display goes blank: so this has to be the last step of a run.
	sim.exits = async (label, act) => {
		await act();
		await sleep(1_000);
		if (!isBlank(await sim.shot(label))) problems.push(`${name} ${label}: the app did not close`);
	};
	try {
		const deadline = Date.now() + 30_000;
		for (;;) {
			await sleep(500);
			try {
				if ((await readLogs()).some((e) => e.message.includes('[qm] ready'))) break;
			} catch {
				// control plane not up yet
			}
			if (Date.now() > deadline) throw new Error('app never became ready');
		}
		await sleep(1_000);
		await run(sim);
		for (const e of await readLogs()) {
			if (e.message.startsWith('[TAURI]')) continue; // simulator-internal noise
			if (e.message.includes('unknown variant `imuControl`')) continue; // the simulator has no motion sensor
			if (query.includes('offline') && e.message.includes('Failed to fetch http://127.0.0.1:3999/')) continue;
			if (/error|warn/i.test(e.level ?? '') || /\[qm\].*(fail|could not)/i.test(e.message)) problems.push(`${name}: [${e.level}] ${e.message}`);
		}
		console.log(`done ${name}`);
	} catch (error) {
		problems.push(`${name}: ${error.message}`);
		for (const e of logs.slice(-15)) problems.push(`  [${e.level}] ${e.message}`);
	} finally {
		child.kill();
	}
}

/** Opens the gesture card over the current page, closes it, and checks the page is back. */
async function card(s, label, kind, page) {
	await s.expect(`${label}-1page`, `${page} card=none`);
	await s.menu(kind, 'gestures');
	await s.expect(`${label}-2card`, `${page} card=gestures`);
	await s.input('click', 1_200);
	await s.expect(`${label}-3back`, `${page} card=none`);
}

const closeItem = (s, label, kind) => s.exits(label, () => s.menu(kind, 'close'));

/** A solo minute runs to its result. */
const finishMinute = (s) => s.sleep(60_500);

const VERIFY = {
	async cards() {
		await withSim('cards-headsup', 'reset&clock=14:59:05&game=breathe', (s) => card(s, '1', 'headsup', 'headsup focus=none'));
		await withSim('cards-stats', 'reset&clock=14:20:00', async (s) => {
			await s.menu('idle', 'stats');
			await card(s, '1', 'idle', 'stats focus=none');
		});
		// Joining at :14 still counts and leaves only 46 s to the result.
		await withSim('cards-result', 'reset&clock=15:00:14&game=far-gaze', async (s) => {
			await s.sleep(46_000);
			await card(s, '1', 'idle', 'result focus=none');
		});
		await withSim('cards-focusdone', 'reset&clock=14:20:00&focus=4', async (s) => {
			await s.menu('idle', 'focus');
			await s.input('click', 6_000);
			await card(s, '1', 'idle', 'focus focus=done');
		});
	},
	async 'cards-games'() {
		for (const game of only ? only.split(',') : GAMES) {
			await withSim(`cards-${game}`, `reset&clock=14:20:00&game=${game}`, async (s) => {
				await s.input('click', 8_000);
				await card(s, '1', 'minute', 'minute solo focus=none');
			});
		}
	},
	async 'menus-idle'() {
		for (const [from, page] of [['home', 'home'], ['stats', 'stats'], ['focus', 'focus']]) {
			await withSim(`idle-${from}`, 'reset&clock=14:20:00&game=far-gaze', async (s) => {
				const here = `${page} focus=none`;
				const goBack = () => (from === 'home' ? Promise.resolve() : s.menu('idle', from));
				await goBack();
				await card(s, '1gestures', 'idle', here);
				for (const to of ['home', 'focus', 'stats']) {
					await goBack();
					await s.menu('idle', to);
					await s.expect(`2to-${to}`, `${to} focus=none`);
				}
				await s.menu('idle', 'home');
				await goBack();
				await s.menu('idle', 'take');
				await s.expect('3take', 'minute solo focus=none');
				await s.menu('minute', 'leave');
				await goBack();
				await closeItem(s, '5close', 'idle');
			});
		}
	},
	async 'menus-focusing'() {
		for (const from of ['focus', 'home', 'stats']) {
			await withSim(`focusing-${from}`, 'reset&clock=14:20:00&game=far-gaze', async (s) => {
				await s.menu('idle', 'focus');
				await s.input('click', 1_500); // 25 minutes
				const goBack = () => s.menu('focusing', from);
				await goBack();
				await card(s, '1gestures', 'focusing', `${from} focus=running`);
				for (const to of ['home', 'focus', 'stats']) {
					await goBack();
					await s.menu('focusing', to);
					await s.expect(`2to-${to}`, `${to} focus=running`);
				}
				await goBack();
				await s.menu('focusing', 'take');
				await s.expect('3take', 'minute solo focus=running');
				await s.menu('minute', 'leave');
				await s.expect('3left', 'home focus=running');
				await goBack();
				await s.menu('focusing', 'end');
				// Ending from the focus page goes home; elsewhere the page stays.
				await s.expect('4end', `${from === 'focus' ? 'home' : from} focus=none`);
				await s.menu('idle', 'focus');
				await s.input('click', 1_500);
				await goBack();
				await closeItem(s, '5close', 'focusing');
			});
		}
	},
	async 'menus-done'() {
		await withSim('done', 'reset&clock=14:20:00&game=far-gaze&focus=4', async (s) => {
			await s.menu('idle', 'focus');
			await s.input('click', 6_000);
			await card(s, '1gestures', 'idle', 'focus focus=done');
			await s.menu('idle', 'focus');
			await s.expect('2to-focus', 'focus focus=done');
			for (const to of ['home', 'stats']) {
				await s.menu('idle', to);
				await s.expect(`2to-${to}`, `${to} focus=done`);
				await s.menu('idle', 'focus');
				await s.expect(`2back-from-${to}`, 'focus focus=done');
			}
			await s.menu('idle', 'take');
			await s.expect('3take', 'minute solo focus=done');
			await s.menu('minute', 'leave');
			await s.menu('idle', 'focus');
			await closeItem(s, '4close', 'idle');
		});
	},
	async 'menus-headsup'() {
		await withSim('headsup', 'reset&clock=14:58:05', async (s) => {
			const here = 'headsup focus=none';
			await s.input('click', 1_500); // take a minute: waits for the shared one
			await s.expect('1page', here);
			await s.menu('headsup', 'change');
			await s.expect('2change', here);
			await card(s, '3gestures', 'headsup', here);
			for (const [item, to] of [['skip', 'home'], ['home', 'home'], ['focus', 'focus'], ['stats', 'stats']]) {
				await s.menu('headsup', item);
				await s.expect(`5${item}`, `${to} focus=none`);
				await s.menu('idle', 'take');
				await s.expect(`5${item}-again`, here);
			}
			await closeItem(s, '6close', 'headsup');
		});
	},
	async 'menus-minute'() {
		await withSim('minute', 'reset&clock=14:20:00&game=far-gaze', async (s) => {
			const here = 'minute solo focus=none';
			await s.input('click', 1_500);
			await card(s, '1gestures', 'minute', here);
			for (const [item, to] of [['leave', 'home'], ['home', 'home'], ['focus', 'focus'], ['stats', 'stats']]) {
				await s.menu('minute', item);
				await s.expect(`3${item}`, `${to} focus=none`);
				await s.menu('idle', 'take');
				await s.expect(`3${item}-again`, here);
			}
			await closeItem(s, '4close', 'minute');
		});
	},
	async 'menus-result'() {
		await withSim('result', 'reset&clock=14:20:00&game=far-gaze', async (s) => {
			const here = 'result focus=none';
			const result = async () => {
				await s.menu('idle', 'take');
				await finishMinute(s);
			};
			await result();
			await card(s, '1gestures', 'idle', here);
			await s.menu('idle', 'home');
			await s.expect('3home', 'home focus=none');
			for (const to of ['focus', 'stats']) {
				await result();
				await s.expect(`4before-${to}`, here);
				await s.menu('idle', to);
				await s.expect(`4${to}`, `${to} focus=none`);
			}
			await result();
			await s.menu('idle', 'take');
			await s.expect('5take', 'minute solo focus=none');
			await finishMinute(s);
			await closeItem(s, '6close', 'idle');
		});
	},
	async 'menus-result-focusing'() {
		await withSim('result-focusing', 'reset&clock=14:20:00&game=far-gaze', async (s) => {
			const here = 'result focus=running';
			const result = async () => {
				await s.menu('focusing', 'take');
				await finishMinute(s);
			};
			await s.menu('idle', 'focus');
			await s.input('click', 1_500);
			await result();
			await card(s, '1gestures', 'focusing', here);
			await s.menu('focusing', 'home');
			await s.expect('3home', 'home focus=running');
			for (const to of ['focus', 'stats']) {
				await result();
				await s.expect(`4before-${to}`, here);
				await s.menu('focusing', to);
				await s.expect(`4${to}`, `${to} focus=running`);
			}
			await result();
			await s.menu('focusing', 'take');
			await s.expect('5take', 'minute solo focus=running');
			await finishMinute(s);
			await s.menu('focusing', 'end');
			await s.expect('6end', 'result focus=none');
			await s.menu('idle', 'focus');
			await s.input('click', 1_500);
			await result();
			await closeItem(s, '7close', 'focusing');
		});
	},
	// An untouched result goes home by itself, during a focus block too.
	async 'result-timeout'() {
		await withSim('result-timeout', 'reset&clock=14:20:00&game=far-gaze', async (s) => {
			await s.menu('idle', 'focus');
			await s.input('click', 1_500);
			await s.menu('focusing', 'take');
			await finishMinute(s);
			await s.expect('1result', 'result focus=running');
			await s.sleep(61_000);
			await s.expect('2home', 'home focus=running');
		});
	},
	async doubletap() {
		await withSim('doubletap', 'reset&clock=14:20:00', async (s) => {
			await s.expect('1home', 'home focus=none');
			await s.exits('2doubletap', () => s.input('double_click', 1_500));
		});
		await withSim('doubletap-focusing', 'reset&clock=14:20:00', async (s) => {
			await s.menu('idle', 'focus');
			await s.input('click', 1_500);
			await s.menu('focusing', 'home');
			await s.expect('1home', 'home focus=running');
			await s.exits('2doubletap', () => s.input('double_click', 1_500));
		});
	},
	async latejoin() {
		await withSim('late-05', 'reset&clock=15:00:05&game=breathe', (s) => s.expect('1', 'minute shared'));
		await withSim('late-30', 'reset&clock=15:00:30&game=breathe', (s) => s.expect('1', 'home focus=none'));
	},
	async offline() {
		await withSim('offline', 'reset&offline&clock=15:59:30&game=breathe', async (s) => {
			await s.expect('1headsup', 'headsup');
			await s.sleep(32_000);
			await s.expect('2start', 'minute shared');
			await s.sleep(30_000);
			await s.expect('3mid', 'minute shared');
			await s.sleep(31_000);
			await s.expect('4result', 'result');
			await s.shot('5phone', 'webview');
			await s.menu('idle', 'stats');
			await s.expect('6stats', 'stats');
		});
	},
	async focus() {
		await withSim('focus', 'reset&clock=14:20:00&game=far-gaze&focus=25', async (s) => {
			await s.menu('idle', 'focus');
			await s.input('click', 1_200);
			await s.expect('1running', 'focus focus=running card=none');
			await s.input('click', 1_200);
			await s.expect('2confirm', 'focus focus=running card=endFocus');
			await s.input('click', 1_200); // No is preselected
			await s.expect('3no', 'focus focus=running card=none');
			await s.input('click', 1_200);
			await s.input('down', 1_000);
			await s.expect('4yes-selected', 'focus focus=running card=endFocus');
			await s.input('click', 1_500);
			await s.expect('5yes', 'home focus=none');
			await s.menu('idle', 'focus');
			await s.input('click', 1_200);
			await s.sleep(26_000);
			await s.expect('6done', 'focus focus=done');
			await s.shot('7phone', 'webview');
			await s.input('click', 1_500);
			await s.expect('8take', 'minute solo focus=none');
		});
	},
};

const scenarios = {
	async verify() {
		for (const part of onlyParts ? onlyParts.split(',') : Object.keys(VERIFY)) await VERIFY[part]();
	},
	async tour() {
		await withSim('tour', 'reset&clock=14:20:00', async (s) => {
			await s.shot('01-home');
			await s.gestures(1);
			await s.shot('01b-home-gestures');
			await s.input('click', 1_200);
			await s.input('down');
			await s.input('down');
			await s.shot('02-home-cursor');
			await s.input('click', 1_200);
			await s.shot('03-stats');
			await s.input('double_click', 1_200);
			await s.input('context_menu', 1_500);
			await s.shot('04-menu-home');
			await s.input('context_menu', 1_000);
			await s.input('down');
			await s.input('click', 1_200);
			await s.shot('05-focus-picker');
			await s.gestures(1);
			await s.shot('05b-focus-picker-gestures');
			await s.input('click', 1_200);
			await s.input('down');
			await s.input('up');
			await s.input('click', 2_000);
			await s.shot('06-focus-running');
			await s.gestures(2);
			await s.shot('06b-focus-running-gestures');
			await s.input('click', 1_200);
			await s.input('click', 1_200);
			await s.shot('07-focus-confirm');
			await s.input('down', 1_000);
			await s.shot('07b-focus-confirm-yes');
			await s.input('double_click', 1_200); // closes the card only
			await s.input('double_click', 1_200);
			await s.shot('08-home-focusing');
			await s.input('context_menu', 1_500);
			await s.shot('09-menu-focusing');
			await s.input('click', 1_500); // first item: End focus
			await s.shot('10-home-after-end');
			await s.shot('11-phone', 'webview');
			await s.input('double_click', 2_000);
			await s.shot('12-exit-dialog');
		});
	},
	async shared() {
		// The local Worker closes a room once its real hour is over, so use the coming one.
		const coming = new Date().getHours() + 1;
		await withSim('shared', `reset&clock=${coming - 1}:59:30&game=breathe`, async (s) => {
			await s.shot('01-headsup');
			await s.input('click');
			await s.shot('02-headsup-ready');
			await s.input('context_menu', 1_500);
			await s.shot('03-menu-headsup');
			await s.input('context_menu', 1_000);
			// Two other wearers join the same minute, straight through the local Worker.
			const hour = new Date();
			hour.setHours(coming, 0, 0, 0);
			const others = [1, 2].map((i) => new WebSocket(`${base.replace(/^http/, 'ws')}/api/room/${hour.getTime() / 3_600_000}?id=sim-other-000${i}`));
			await s.sleep(28_000);
			await s.shot('04-minute-start');
			await s.input('long_press', 1_500);
			await s.input('long_press_release', 500);
			await s.sleep(9_000);
			await s.shot('05-minute-mid');
			await s.input('context_menu', 1_500);
			await s.shot('06-menu-minute');
			await s.input('down');
			await s.input('click', 1_500); // Gestures
			await s.shot('06b-minute-gestures');
			await s.input('click', 1_000);
			await s.sleep(44_000);
			await s.shot('07-result');
			await s.shot('08-phone', 'webview');
			await s.input('click', 1_200);
			await s.shot('09-home');
			others.forEach((ws) => ws.close());
		});
	},
	async games() {
		const run = (game) =>
			withSim(`game-${game}`, `reset&clock=14:20:00&game=${game}`, async (s) => {
				await s.input('click', 1_500);
				await s.shot('1-start');
				if (game === 'stretch') await s.input('click', 800);
				if (game === 'five-senses') for (let i = 0; i < 3; i++) await s.input('click', 500);
				await s.sleep(game === 'time-sense' ? 6_500 : 6_000);
				if (game === 'time-sense') await s.input('click', 800);
				await s.shot('2-early');
				await s.sleep(3_000);
				await s.input('down');
				await s.shot('2b-swipe');
				await s.sleep(14_300); // keeps '3-mid' where it was
				await s.shot('3-mid');
				await s.sleep(20_000);
				await s.shot('4-late');
				await s.sleep(18_000);
				await s.shot('5-result');
			});
		// One at a time: simulators started together never finish loading the page.
		for (const game of only ? only.split(',') : GAMES) await run(game);
	},
};

await mkdir(out, { recursive: true });
for (const name of args.length ? args : Object.keys(scenarios)) await scenarios[name]();
console.log(problems.length ? `\nPROBLEMS\n${problems.join('\n')}` : '\nno console errors or warnings');
process.exit(problems.length ? 1 : 0);
