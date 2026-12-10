import type { Controller } from '../core/controller';
import type { DevParams } from './dev-params';

/** Development only: cuts a new focus block short, and says which page is up so scripts/sim-audit.mjs can check it. */
export function watchInDev(controller: Controller, dev: DevParams, now: () => number): void {
	let last = '';
	controller.subscribe(() => {
		const { screen, data, focusDone, card, minute } = controller.state;
		if (dev.focusSeconds && data.focus && !data.focus.done) data.focus.endsAt = Math.min(data.focus.endsAt, now() + dev.focusSeconds * 1000);
		const focus = !data.focus ? 'none' : focusDone ? 'done' : 'running';
		const kind = minute ? ` ${minute.shared ? 'shared' : 'solo'}` : '';
		const page = `${screen}${kind} focus=${focus} card=${card?.kind ?? 'none'}`;
		if (page !== last) console.log(`[qm] page ${(last = page)}`);
	});
}
