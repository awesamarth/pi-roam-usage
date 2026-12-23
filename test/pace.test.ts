// A limit's pace: against an even use, and when it runs out.
import assert from "node:assert/strict";
import { it } from "node:test";
import { type EpochMs, epochOf } from "@earendil-works/pi-roam/v1";
import { paceOf } from "../pace.ts";

const HOUR = 3_600_000;
const NOW = 1_798_000_000_000;
const limit = (label: string, left: number, hoursLeft: number | null) => ({
	label,
	left,
	resetsAt: hoursLeft === null ? null : (epochOf(NOW + hoursLeft * HOUR) as EpochMs),
});

for (const [name, given, expected] of [
	["used less than evenly", limit("5h", 87, 2.5), { kind: "ahead", even: 50 }],
	["about even", limit("5h", 48, 2.5), { kind: "on-pace", even: 50 }],
	// 80% in 2.5 h: the last 20% go in 37.5 min.
	["used faster", limit("5h", 20, 2.5), { kind: "runs-out", even: 50, at: NOW + 0.625 * HOUR }],
	["a model's own weekly limit", limit("wk Fable", 100, 84), { kind: "ahead", even: 50 }],
	["used up", limit("5h", 0, 2.5), undefined],
	["no reset time", limit("5h", 50, null), undefined],
	["already reset", limit("5h", 50, -1), undefined],
	["a month", limit("mo", 50, 24), undefined],
] as const) {
	it(name, () => assert.deepEqual(paceOf(given, NOW), expected));
}
