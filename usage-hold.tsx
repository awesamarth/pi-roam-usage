// For the page's life: the command where no composer handles it (every plan, as a page of the command menu), and the
// way around the composer swallowing Cmd/Ctrl+Shift+U.
import { useCommand } from "@earendil-works/pi-roam/v1/web";
import { useEffect } from "react";
import { openPopover, ShowUsage } from "./show-usage.ts";
import { UsagePanel } from "./usage-panel.tsx";
import { useUsage } from "./use-usage.ts";

export function UsageHold() {
	useCommand(ShowUsage, () => {
		if (openPopover.close === undefined) return { page: <UsagePage /> };
		openPopover.close();
		return undefined;
	});
	useEffect(() => {
		// Elanor's composer cancels Cmd/Ctrl+U to stop underlining, with Shift held too, and the page leaves a cancelled
		// key alone. The press is given to the page again, at the window, so the composer never sees the second one and the
		// person's own keys still decide. Remove once the composer looks at Shift.
		const again = (event: KeyboardEvent) => {
			if (!event.isTrusted || !event.defaultPrevented || event.repeat) return;
			if (!event.shiftKey || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "u") return;
			if (!(event.target instanceof Element) || event.target.closest("[data-composer-field]") === null) return;
			window.dispatchEvent(new KeyboardEvent("keydown", event));
		};
		window.addEventListener("keydown", again);
		return () => window.removeEventListener("keydown", again);
	}, []);
	return null;
}

function UsagePage() {
	return <UsagePanel {...useUsage()} />;
}
