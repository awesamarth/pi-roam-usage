// Plan usage on the page: the figure in every session's composer, the command and its key, the texts.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { command, pageHold } from "@earendil-works/pi-roam/v1/web";
import { composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { messages } from "./messages.ts";
import { usagePlugin } from "./plugin.ts";
import { ShowUsage } from "./show-usage.ts";
import { UsageFigure } from "./usage-figure.tsx";
import { UsageHold } from "./usage-hold.tsx";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	command(self, ShowUsage);
	pageHold(self, UsageHold);
	composerPart(self, { slot: "footer", part: usagePlugin.id("figure"), component: UsageFigure });
});
