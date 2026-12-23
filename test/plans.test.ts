// The providers' answers as limits: percent left, reset times, and nothing made up for what is missing.
import assert from "node:assert/strict";
import { it } from "node:test";
import { claudeLimits, codexLimits, deepseekBalance, zaiLimits } from "../plans.ts";

it("reads Claude's limits, leaving out the ones it doesn't have", () => {
	const answer = {
		five_hour: { utilization: 3, resets_at: "2026-12-22T03:20:00Z" },
		seven_day: { utilization: 130, resets_at: null },
		seven_day_opus: null,
	};
	assert.deepEqual(claudeLimits(answer), [
		{ label: "5h", left: 97, resetsAt: Date.parse("2026-12-22T03:20:00Z") },
		{ label: "wk", left: 0, resetsAt: null },
	]);
	assert.deepEqual(claudeLimits({}), []);
});

it("reads Claude's list, with Fable's own weekly limit", () => {
	const limits = [
		{ kind: "session", percent: 13, resets_at: null, scope: null },
		{ kind: "weekly_all", percent: 12, resets_at: null, scope: null },
		{ kind: "weekly_scoped", percent: 0, resets_at: null, scope: { model: { display_name: "Fable" } } },
		{ kind: "something_new", percent: 1, resets_at: null, scope: null },
	];
	assert.deepEqual(claudeLimits({ limits, five_hour: { utilization: 99 } }), [
		{ label: "5h", left: 87, resetsAt: null },
		{ label: "wk", left: 88, resetsAt: null },
		{ label: "wk Fable", left: 100, resetsAt: null },
	]);
});

it("names Codex's limits by their length", () => {
	const answer = {
		rate_limit: {
			primary_window: { used_percent: 0, limit_window_seconds: 18_000, reset_at: 1_797_900_000 },
			secondary_window: { used_percent: 4, limit_window_seconds: 604_800, reset_at: 1_798_300_000 },
		},
	};
	assert.deepEqual(codexLimits(answer), [
		{ label: "5h", left: 100, resetsAt: 1_797_900_000_000 },
		{ label: "wk", left: 96, resetsAt: 1_798_300_000_000 },
	]);
	assert.deepEqual(codexLimits({}), []);
});

it("reads DeepSeek's balance", () => {
	const info = (currency: string, total_balance: string) => ({ currency, total_balance });
	assert.deepEqual(deepseekBalance({ balance_infos: [info("USD", "0.00")] }), { text: "$0.00", empty: true });
	assert.deepEqual(deepseekBalance({ balance_infos: [info("USD", "1.50"), info("CNY", "3")] }), {
		text: "$1.50 + ¥3.00",
		empty: false,
	});
	assert.equal(deepseekBalance({}), null);
});

it("reads Z.AI's token limits alone", () => {
	const limits = [
		{ type: "TOKENS_LIMIT", unit: 3, number: 5, percentage: 40, nextResetTime: 1_797_900_000_000 },
		{ type: "TOKENS_LIMIT", unit: 6, number: 1, percentage: 10 },
		{ type: "TIME_LIMIT", unit: 5, number: 1, percentage: 1 },
	];
	assert.deepEqual(zaiLimits({ data: { limits } }), [
		{ label: "5h", left: 60, resetsAt: 1_797_900_000_000 },
		{ label: "wk", left: 90, resetsAt: null },
	]);
	assert.deepEqual(zaiLimits({ code: 401, success: false }), []);
});
