import { TABS } from './tabs';

export function BottomNav({ activeId, onNavigate }: { activeId: string; onNavigate(id: string): void }) {
	return (
		<nav className="flex items-center border-t border-border bg-surface pt-1 pb-[max(16px,env(safe-area-inset-bottom,0px))]">
			{TABS.map(({ id, label, Icon, IconActive }) => {
				const active = id === activeId;
				const TabIcon = active ? IconActive : Icon;
				return (
					<button
						key={id}
						type="button"
						aria-label={label}
						aria-current={active ? 'page' : undefined}
						onClick={() => onNavigate(id)}
						className={`flex flex-1 items-center justify-center py-3 cursor-pointer transition-colors ${active ? 'text-accent' : 'text-text-dim'}`}
					>
						<TabIcon width={28} height={28} />
					</button>
				);
			})}
		</nav>
	);
}
