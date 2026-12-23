// The plans' usage as a component reads it: read again as it mounts and every ten minutes while the window is visible, and as it shows again.
import { useAction, useHeld, useMe } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent } from "react";
import { PlanUsage, type Usage } from "./contract.ts";

const EVERY_MS = 10 * 60_000;
const READ = ["usage"] as const;

export type PlansUsage = {
	/** `undefined`: not an owner, or not here yet. `null`: never read yet. */
	readonly usage: Usage | null | undefined;
	readonly refresh: () => void;
	readonly pending: boolean;
	readonly error: string | undefined;
};

export function useUsage(): PlansUsage {
	const me = useMe();
	// Only an owner asks: the server admits nobody else.
	const owner = me?.kind === "person" && me.owner;
	const hold = useHeld(PlanUsage, owner ? {} : undefined, READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const action = useAction(held);
	const refresh = () => {
		if (held !== undefined) void action.run((ctx) => held.plain.refresh({}, ctx));
	};
	const refreshVisible = useEffectEvent(() => {
		if (document.visibilityState === "visible") refresh();
	});
	const refreshUnread = useEffectEvent(refresh);
	const ready = held !== undefined;
	// Never read, also once the server restarted: it keeps the last answer in memory only.
	const unread = held?.data.usage === null;
	useEffect(() => {
		if (unread) refreshUnread();
	}, [unread]);
	useEffect(() => {
		if (!ready) return;
		refreshVisible();
		const timer = setInterval(refreshVisible, EVERY_MS);
		// Hidden behind another window it reads nothing, so it reads as it shows again.
		document.addEventListener("visibilitychange", refreshVisible);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", refreshVisible);
		};
	}, [ready]);
	return { usage: held?.data.usage, refresh, pending: action.pending, error: action.error };
}
