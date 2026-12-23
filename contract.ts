// What the page gets: the plans as last read, and a method to read them again. Never a token.
import {
	arr,
	bool,
	EpochMs,
	int,
	lit,
	method,
	nul,
	obj,
	Server,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { usagePlugin } from "./plugin.ts";

/** One limit of a plan: its length ("5h", "wk"), the percent left and when it resets. */
export const Limit = obj({
	label: str(),
	left: int({ min: 0, max: 100 }),
	resetsAt: union([nul(), EpochMs]),
});
export type Limit = Static<typeof Limit>;

/** Why a plan could not be read. */
export const Problem = union([lit("expired"), lit("limited"), lit("failed")]);
export type Problem = Static<typeof Problem>;

/** A plan or account as last read: its limits or balance, or why there are none. One without a login isn't listed. */
export const Plan = obj({
	id: union([lit("claude"), lit("codex"), lit("deepseek"), lit("zai")]),
	tier: union([nul(), str()]),
	limits: arr(Limit),
	/** What is left on a pay-as-you-go account, as written ("$4.20"), and whether it is used up. */
	balance: union([nul(), obj({ text: str(), empty: bool() })]),
	problem: union([nul(), Problem]),
});
export type Plan = Static<typeof Plan>;

export const Usage = obj({ readAt: EpochMs, plans: arr(Plan) });
export type Usage = Static<typeof Usage>;

/** The plans' usage. Owners only: the logins read are the ones of this machine's user. */
export const PlanUsage = usagePlugin.remote("plans", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: { usage: union([nul(), Usage]) },
	methods: {
		/** Reads every plan again, unless they were read moments ago. */
		refresh: method(obj({}), nul()),
	},
});
