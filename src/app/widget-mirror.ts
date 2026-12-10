import { widgetStreak } from '../../server/shared/streak';
import type { SavedData } from '../core/data';
import type { QueueStorage } from '../net/api';

/** The widget and notification backend read these through the widget request: only changed values are written. */
export function createWidgetMirror(storage: QueueStorage, tz: () => number): (saved: SavedData) => void {
	const written = new Map<string, string>();
	return (saved) => {
		const streak = widgetStreak(saved.days);
		const values: Record<string, string> = {
			'qm.tz': String(tz()),
			'qm.streak': String(streak?.streak ?? 0),
			'qm.afterMiss': String(streak?.afterMiss ?? 0),
			'qm.lastDay': streak?.lastDay ?? 'none',
			'qm.days': [...saved.days].sort().slice(-7).join(',') || 'none',
			'qm.reminders': saved.settings.reminders.join(',') || 'none',
		};
		for (const [key, value] of Object.entries(values)) {
			if (written.get(key) === value) continue;
			written.set(key, value);
			void storage.set(key, value);
		}
	};
}
