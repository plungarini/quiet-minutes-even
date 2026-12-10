// Named imports, so only these six icons are bundled and not the whole set.
import { IcMenuEvenHub, IcMenuEvenHubHighlighted, IcMenuGear, IcMenuGearHighlighted, IcMenuHome, IcMenuHomeHighlighted } from 'even-toolkit/web/icons/svg-icons';

export const TABS = [
	{ id: 'today', label: 'Today', title: 'Today', Icon: IcMenuHome, IconActive: IcMenuHomeHighlighted },
	{ id: 'games', label: 'Games', title: 'Games', Icon: IcMenuEvenHub, IconActive: IcMenuEvenHubHighlighted },
	{ id: 'settings', label: 'Settings', title: 'Settings', Icon: IcMenuGear, IconActive: IcMenuGearHighlighted },
];
