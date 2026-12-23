// The plugin's texts people read.
import { usagePlugin } from "./plugin.ts";

export const messages = usagePlugin.messages({
	en: {
		show: "Show plan usage",
		title: "Plan usage",
		loading: "Usage…",
		claude: "Claude",
		codex: "Codex",
		deepseek: "DeepSeek",
		zai: "Z.AI",
		balance: (amount: string) => `${amount} left`,
		none: "No logins found. Sign in to Claude Code or Codex on this machine.",
		figure: (limit: string, left: number) => `${limit} ${left}%`,
		figureName: (plan: string, limits: string) => `${plan} usage left: ${limits}`,
		weekly: "Weekly",
		monthly: "Monthly",
		days: (count: number) => (count === 1 ? "1 day" : `${count} days`),
		hours: (count: number) => (count === 1 ? "1 hour" : `${count} hours`),
		limitOf: (limit: string, model: string) => `${limit}, ${model}`,
		left: (left: number) => `${left}% left`,
		resets: (when: string) => `Resets ${when}`,
		readAt: (when: string) => `Checked ${when}`,
		refresh: "Refresh",
		expiredClaude: "Login expired. Run claude once to renew it.",
		expiredCodex: "Login expired. Run codex once to renew it.",
		expiredKey: "Key rejected. Update it in OpenCode.",
		limited: "Asked too often. Try again in a minute.",
		failed: "Couldn't read the usage.",
	},
});
