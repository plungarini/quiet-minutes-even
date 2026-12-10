import { OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import type { Gesture } from '../core/controller';

export type HostInput =
	| { kind: 'gesture'; gesture: Gesture }
	| { kind: 'menu'; itemID: number }
	| { kind: 'motion'; x: number; y: number; z: number }
	| { kind: 'foreground' }
	| { kind: 'exit' };

const GESTURES: Partial<Record<OsEventTypeList, Gesture>> = {
	[OsEventTypeList.CLICK_EVENT]: 'tap',
	[OsEventTypeList.DOUBLE_CLICK_EVENT]: 'doubleTap',
	[OsEventTypeList.SCROLL_TOP_EVENT]: 'up',
	[OsEventTypeList.SCROLL_BOTTOM_EVENT]: 'down',
	[OsEventTypeList.LONG_PRESS_EVENT]: 'holdStart',
	[OsEventTypeList.LONG_PRESS_RELEASE_EVENT]: 'holdEnd',
};

export function readEvent(event: EvenHubEvent): HostInput | null {
	if (event.menuItemClickEvent?.itemID !== undefined) return { kind: 'menu', itemID: event.menuItemClickEvent.itemID };

	const source = event.textEvent ?? event.listEvent ?? event.sysEvent;
	if (!source) return null; // audio and other payloads are not taps
	// Zero (a click) may be omitted by the host.
	const type = source.eventType ?? OsEventTypeList.CLICK_EVENT;

	if (type === OsEventTypeList.IMU_DATA_REPORT) {
		const imu = event.sysEvent?.imuData;
		return imu ? { kind: 'motion', x: imu.x ?? 0, y: imu.y ?? 0, z: imu.z ?? 0 } : null;
	}
	if (type === OsEventTypeList.FOREGROUND_ENTER_EVENT) return { kind: 'foreground' };
	if (type === OsEventTypeList.SYSTEM_EXIT_EVENT || type === OsEventTypeList.ABNORMAL_EXIT_EVENT) return { kind: 'exit' };
	const gesture = GESTURES[type];
	return gesture ? { kind: 'gesture', gesture } : null;
}
