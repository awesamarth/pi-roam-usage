// Reads what is left on the plans and accounts this machine's tools are signed in to: Claude (Claude Code's login), Codex
// (the Codex CLI's), DeepSeek and Z.AI (the keys OpenCode keeps). One without a login is left out.
// Read-only: a token goes only to its own provider, is never logged or kept, and is never refreshed here (a refresh
// would sign that tool out). Only DeepSeek documents its endpoint. Ported from pi-lean-usage.
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { epochOf } from "@earendil-works/pi-roam/v1";
import type { Limit, Plan, Problem } from "./contract.ts";

const TIMEOUT_MS = 15_000;

type Json = Readonly<Record<string, unknown>>;

/** A problem to show instead of a plan's limits. */
class PlanProblem extends Error {
	readonly problem: Problem;
	constructor(problem: Problem) {
		super(problem);
		this.problem = problem;
	}
}

const isJson = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const json = (value: unknown): Json => (isJson(value) ? value : {});
const text = (value: unknown): string | undefined => (typeof value === "string" && value !== "" ? value : undefined);

function parsed(raw: string | undefined): Json {
	try {
		return raw === undefined ? {} : json(JSON.parse(raw));
	} catch {
		return {};
	}
}

const file = (...path: string[]) => readFile(join(homedir(), ...path), "utf8").catch(() => undefined);

async function get(url: string, headers: Record<string, string>): Promise<Json> {
	const answer = await fetch(url, {
		headers: { Accept: "application/json", ...headers },
		redirect: "error",
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});
	if (answer.status === 401 || answer.status === 403) throw new PlanProblem("expired");
	if (answer.status === 429) throw new PlanProblem("limited");
	if (!answer.ok) throw new PlanProblem("failed");
	return json(await answer.json());
}

function limit(label: string, used: unknown, resets: unknown): Limit[] {
	if (typeof used !== "number" || !Number.isFinite(used)) return [];
	const at = typeof resets === "number" ? resets * 1000 : typeof resets === "string" ? Date.parse(resets) : Number.NaN;
	return [
		{
			label,
			left: Math.round(100 - Math.min(100, Math.max(0, used))),
			resetsAt: Number.isFinite(at) ? epochOf(Math.round(at)) : null,
		},
	];
}

/** The limits in Claude's answer: its list, which names a model's own weekly limit (Fable's), else its older fields. */
export function claudeLimits(answer: Json): Limit[] {
	const listed = (Array.isArray(answer.limits) ? answer.limits : []).flatMap((each: unknown) => {
		const { kind, percent, resets_at, scope } = json(each);
		const model = text(json(json(scope).model).display_name);
		if (kind === "session") return limit("5h", percent, resets_at);
		if (kind === "weekly_all") return limit("wk", percent, resets_at);
		return kind === "weekly_scoped" && model !== undefined ? limit(`wk ${model}`, percent, resets_at) : [];
	});
	if (listed.length > 0) return listed;
	const window = (key: string, label: string) => {
		const { utilization, resets_at } = json(answer[key]);
		return limit(label, utilization, resets_at);
	};
	return [
		...window("five_hour", "5h"),
		...window("seven_day", "wk"),
		...window("seven_day_opus", "wk Opus"),
		...window("seven_day_sonnet", "wk Sonnet"),
	];
}

/** The limits in ChatGPT's answer. */
export function codexLimits(answer: Json): Limit[] {
	const limits = json(answer.rate_limit);
	return [limits.primary_window, limits.secondary_window].flatMap((window) => {
		const { used_percent, limit_window_seconds, reset_at } = json(window);
		return limit(lengthOf(limit_window_seconds), used_percent, reset_at);
	});
}

function lengthOf(seconds: unknown): string {
	const hours = typeof seconds === "number" ? Math.round(seconds / 3600) : 0;
	if (hours >= 24 * 27) return "mo";
	if (hours >= 24 * 7 - 1) return "wk";
	return hours >= 24 ? `${Math.round(hours / 24)}d` : `${hours}h`;
}

/** Claude Code's login: macOS Keychain, else its file. */
async function claudeLogin(): Promise<Json> {
	const keychain =
		process.platform === "darwin"
			? await new Promise<string | undefined>((done) => {
					const args = ["find-generic-password", "-s", "Claude Code-credentials", "-w"];
					execFile("/usr/bin/security", args, { timeout: 5000 }, (error, out) => done(error ? undefined : out));
				})
			: undefined;
	const login = json(parsed(keychain).claudeAiOauth);
	return text(login.accessToken) === undefined
		? json(parsed(await file(".claude", ".credentials.json")).claudeAiOauth)
		: login;
}

/** What a reader found; `undefined`: no login for it here. */
type Found = Pick<Plan, "tier" | "limits" | "balance"> | undefined;

async function claude(): Promise<Found> {
	const login = await claudeLogin();
	const token = text(login.accessToken);
	if (token === undefined) return undefined;
	if (typeof login.expiresAt === "number" && login.expiresAt <= Date.now()) throw new PlanProblem("expired");
	const answer = await get("https://api.anthropic.com/api/oauth/usage", {
		Authorization: `Bearer ${token}`,
		"anthropic-beta": "oauth-2025-04-20",
	});
	return { tier: text(login.subscriptionType) ?? null, limits: claudeLimits(answer), balance: null };
}

async function codex(): Promise<Found> {
	const tokens = json(parsed(await file(".codex", "auth.json")).tokens);
	const token = text(tokens.access_token);
	const account = text(tokens.account_id);
	if (token === undefined || account === undefined) return undefined;
	const answer = await get("https://chatgpt.com/backend-api/wham/usage", {
		Authorization: `Bearer ${token}`,
		"chatgpt-account-id": account,
		"User-Agent": "pi-roam-usage",
	});
	return { tier: text(answer.plan_type) ?? null, limits: codexLimits(answer), balance: null };
}

/** The key OpenCode keeps for the first of `providers` it has one for. */
async function openCodeKey(...providers: string[]): Promise<string | undefined> {
	const logins = parsed(await file(".local", "share", "opencode", "auth.json"));
	return providers.map((provider) => text(json(logins[provider]).key)).find((key) => key !== undefined);
}

async function deepseek(): Promise<Found> {
	const key = await openCodeKey("deepseek");
	if (key === undefined) return undefined;
	const answer = await get("https://api.deepseek.com/user/balance", { Authorization: `Bearer ${key}` });
	return { tier: null, limits: [], balance: deepseekBalance(answer) };
}

/** The balance in DeepSeek's answer, a part per currency. */
export function deepseekBalance(answer: Json): Plan["balance"] {
	const parts = (Array.isArray(answer.balance_infos) ? answer.balance_infos : []).flatMap((info: unknown) => {
		const { currency, total_balance } = json(info);
		const amount = Number(text(total_balance) ?? Number.NaN);
		return Number.isFinite(amount) ? [{ amount, currency: text(currency) ?? "USD" }] : [];
	});
	if (parts.length === 0) return null;
	const symbols: Readonly<Record<string, string>> = { USD: "$", CNY: "¥" };
	return {
		text: parts
			.map(({ amount, currency }) => `${symbols[currency] ?? `${currency} `}${amount.toFixed(2)}`)
			.join(" + "),
		empty: parts.every(({ amount }) => amount <= 0),
	};
}

async function zai(): Promise<Found> {
	const key = await openCodeKey("zai-coding-plan", "zai");
	if (key === undefined) return undefined;
	const answer = await get("https://api.z.ai/api/monitor/usage/quota/limit", { Authorization: `Bearer ${key}` });
	// It refuses with HTTP 200 and says so in the body.
	if (answer.code === 401) throw new PlanProblem("expired");
	const limits = zaiLimits(answer);
	// A key without a Coding Plan has no limits to show.
	return limits.length === 0 ? undefined : { tier: text(json(answer.data).level) ?? null, limits, balance: null };
}

/** The token limits in Z.AI's answer: its unit 3 is hours, 6 the weekly one. */
export function zaiLimits(answer: Json): Limit[] {
	const { limits } = json(answer.data);
	return (Array.isArray(limits) ? limits : []).flatMap((each: unknown) => {
		const { type, unit, number, percentage, nextResetTime } = json(each);
		if (type !== "TOKENS_LIMIT" || (unit !== 3 && unit !== 6)) return [];
		const label = unit === 6 ? "wk" : `${typeof number === "number" ? number : 5}h`;
		return limit(label, percentage, typeof nextResetTime === "number" ? nextResetTime / 1000 : null);
	});
}

async function plan(id: Plan["id"], read: () => Promise<Found>): Promise<Plan[]> {
	try {
		const found = await read();
		if (found === undefined) return [];
		const problem = found.limits.length === 0 && found.balance === null ? "failed" : null;
		return [{ id, ...found, problem }];
	} catch (error) {
		const problem = error instanceof PlanProblem ? error.problem : "failed";
		return [{ id, tier: null, limits: [], balance: null, problem }];
	}
}

/** Every plan signed in to, now; one that can't be read says why and never fails the others. */
export async function readPlans(): Promise<Plan[]> {
	const plans = [plan("claude", claude), plan("codex", codex), plan("deepseek", deepseek), plan("zai", zai)];
	return (await Promise.all(plans)).flat();
}
