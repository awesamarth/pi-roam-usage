// The command: a session's composer handles it where its model has a plan; elsewhere the page answers it.
import { type Command, MonitoringIcon } from "@earendil-works/pi-roam/v1/web";
import { messages } from "./messages.ts";
import { usagePlugin } from "./plugin.ts";

/**
 * Closes the open popover, if one is. An open popover has the focus outside its composer, so the next press reaches the
 * page's handler, which closes it by this instead of showing the plans a second time.
 */
export const openPopover: { close: (() => void) | undefined } = { close: undefined };

export const ShowUsage: Command = {
	id: usagePlugin.id("show"),
	title: messages.message("show"),
	icon: MonitoringIcon,
	keys: ["mod+shift+u"],
};
