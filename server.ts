// The plans' usage on the server, in memory only: one read at a time, shared by every window, at most one per 10 s.
import { defineFacet, epochNow } from "@earendil-works/pi-roam/v1";
import { admitOwner } from "@earendil-works/pi-roam/v1/server";
import { PlanUsage, type Usage } from "./contract.ts";
import { readPlans } from "./plans.ts";

const FRESH_MS = 10_000;

export default defineFacet((host) => {
	host.serve(
		PlanUsage,
		(_params, _principal, _admitted, self) => {
			const usage = self.writable<Usage | null>(null);
			let reading: Promise<void> | undefined;
			const read = async () => {
				const plans = await readPlans();
				usage.set({ readAt: epochNow(), plans });
			};
			return {
				usage: self.derive([usage], ([now]) => now),
				refresh: async () => {
					if (usage.value !== null && epochNow() - usage.value.readAt < FRESH_MS) return null;
					reading ??= read().finally(() => {
						reading = undefined;
					});
					await reading;
					return null;
				},
			};
		},
		{ admit: admitOwner },
	);
});
