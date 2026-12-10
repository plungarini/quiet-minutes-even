import {
	CreateStartUpPageContainer,
	ImageRawDataUpdate,
	ImageRawDataUpdateResult,
	RebuildPageContainer,
	StartUpPageCreateResult,
	TextContainerUpgrade,
	type EvenAppBridge,
} from '@evenrealities/even_hub_sdk';
import type { HudView } from '../screens';
import { REGIONS, cardHeight, onScreen, type Region } from './layout';
import { imagesFor, pageParams } from './page-params';

/** Turns views into the cheapest SDK call, one at a time; only the newest pending view is sent. */
export class HudSession {
	private shown: HudView | null = null;
	private pending: HudView | null = null;
	private busy = false;
	private reported = false;

	constructor(private readonly bridge: EvenAppBridge) {}

	/** True once everything asked for has been sent. */
	get idle(): boolean {
		return !this.busy;
	}

	render(view: HudView): void {
		this.pending = view;
		if (!this.busy) void this.drain();
	}

	private async drain(): Promise<void> {
		this.busy = true;
		try {
			while (this.pending) {
				const view = this.pending;
				this.pending = null;
				await this.send(view);
			}
		} catch (error) {
			console.error('[qm] render failed', error);
		} finally {
			this.busy = false;
		}
	}

	private async send(page: HudView): Promise<void> {
		const view = onScreen(page);
		const shown = this.shown;
		if (!shown) {
			const created = await this.bridge.createStartUpPageContainer(new CreateStartUpPageContainer(pageParams(view)));
			// A reload keeps the previous page alive on the host: take it over.
			if (created !== StartUpPageCreateResult.success && !(await this.rebuild(view))) {
				// Every later render retries, so say it once. A plain browser always lands here.
				if (!this.reported) console.error('[qm] could not create the glasses page', created);
				this.reported = true;
				return;
			}
			this.shown = view;
			await this.draw(view);
			console.log('[qm] ready');
			return;
		}
		if (shown.frame !== view.frame || shown.menu !== view.menu || shown.wordmark !== view.wordmark || cardHeight(shown) !== cardHeight(view)) {
			if (!(await this.rebuild(view))) return;
			this.shown = view;
			await this.draw(view);
			return;
		}
		const next = { ...shown };
		for (const region of Object.keys(REGIONS) as Region[]) {
			if (shown[region] === view[region]) continue;
			const { containerID, containerName } = REGIONS[region];
			const ok = await this.bridge.textContainerUpgrade(new TextContainerUpgrade({ containerID, containerName, content: view[region] ?? ' ' }));
			if (ok) Object.assign(next, { [region]: view[region] });
		}
		this.shown = next;
	}

	/** Image containers start empty after every create or rebuild, and take one send at a time. */
	private async draw(view: HudView): Promise<void> {
		for (const { box, bytes } of imagesFor(view)) {
			const { containerID, containerName } = box;
			const update = new ImageRawDataUpdate({ containerID, containerName, imageData: await bytes() });
			let result = await this.bridge.updateImageRawData(update);
			if (result !== ImageRawDataUpdateResult.success) {
				// The host may still be laying out the new page.
				await new Promise((done) => setTimeout(done, 400));
				result = await this.bridge.updateImageRawData(update);
			}
			if (result !== ImageRawDataUpdateResult.success) console.warn(`[qm] could not draw ${containerName}`, result);
		}
	}

	private rebuild(view: HudView): Promise<boolean> {
		return this.bridge.rebuildPageContainer(new RebuildPageContainer(pageParams(view)));
	}
}
