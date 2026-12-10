/**
 * Shuffle bag: every enabled game is dealt once before any repeats, and the same
 * game never comes twice in a row.
 */
export function refillBag(bag: readonly string[], enabled: readonly string[], last: string | null, random = Math.random): string[] {
	const kept = bag.filter((id) => enabled.includes(id));
	if (kept.length) return kept;
	const fresh = [...enabled];
	for (let i = fresh.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[fresh[i], fresh[j]] = [fresh[j], fresh[i]];
	}
	if (fresh.length > 1 && fresh[0] === last) fresh.push(fresh.shift()!);
	return fresh;
}

/** Move the offered game to the back, so the wearer sees the next one. */
export function skipOffer(bag: readonly string[], enabled: readonly string[], random = Math.random): string[] {
	if (bag.length > 1) return [...bag.slice(1), bag[0]];
	const others = enabled.filter((id) => id !== bag[0]);
	if (!others.length) return [...bag];
	return [...refillBag([], others, null, random), ...bag];
}
