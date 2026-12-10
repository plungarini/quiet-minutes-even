import { plural } from '../../../server/shared/copy';
import { clockText } from '../../../server/shared/time';
import type { LogEntry } from '../../core/data';

/**
 * Plain text that pastes into any chat: what you did, how long you have kept at it, and an invitation.
 * Never states a count we do not know, and "shared" only when the minute was.
 */
export function shareText(entry: LogEntry, streak: number, tz: number): string {
	const others = entry.shared && entry.n !== null && entry.n > 1 ? ` with ${plural(entry.n - 1, 'other')}` : '';
	const what = entry.shared ? `the shared ${clockText(entry.at, tz)} quiet minute${others}` : 'a quiet minute';
	const run = streak > 1 ? `\n${streak} days in a row.` : '';
	return `🌱 I took ${what}.${run}\n\nEveryone takes a minute together, on the hour. Find Quiet Minutes on Even Hub.`;
}

export async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		const area = document.createElement('textarea');
		area.value = text;
		document.body.append(area);
		area.select();
		const ok = document.execCommand?.('copy') ?? false;
		area.remove();
		return ok;
	}
}
