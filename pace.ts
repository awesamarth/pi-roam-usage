// Whether a limit lasts until it resets at the rate it was used so far. Plain data, no page code.
import type { Limit } from "./contract.ts";

const HOUR = 3_600_000;
/** How far from an even use still counts as on pace, in percent of the limit. */
const NEAR = 3;

/** `even`: the percent that would be left had it been used evenly. */
export type Pace = { readonly even: number } & (
	| { readonly kind: "ahead" | "on-pace" }
	| { readonly kind: "runs-out"; readonly at: number }
);

/** `limit`'s pace at `now`; none where its start or its end isn't known, or once it is used up. */
export function paceOf(limit: Limit, now: number): Pace | undefined {
	const length = lengthOf(limit.label);
	if (length === undefined || limit.resetsAt === null || limit.left === 0) return undefined;
	const remaining = limit.resetsAt - now;
	if (remaining <= 0 || remaining > length) return undefined;
	const even = (100 * remaining) / length;
	if (limit.left > even + NEAR) return { kind: "ahead", even };
	if (limit.left >= even - NEAR) return { kind: "on-pace", even };
	// Used more than evenly, so it runs out before the reset.
	const at = now + (limit.left * (length - remaining)) / (100 - limit.left);
	return { kind: "runs-out", even, at };
}

/** How long the limit named `label` runs ("5h", "3d", "wk Fable"), in ms; a month's length isn't known. */
function lengthOf(label: string): number | undefined {
	const [length = ""] = label.split(" ");
	if (length === "wk") return 7 * 24 * HOUR;
	const count = Number.parseInt(length, 10);
	if (!Number.isFinite(count) || count <= 0) return undefined;
	return length.endsWith("h") ? count * HOUR : length.endsWith("d") ? count * 24 * HOUR : undefined;
}
