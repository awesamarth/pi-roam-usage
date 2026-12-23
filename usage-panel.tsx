// Every plan in detail: each limit as a bar, when it resets, why a plan can't be read, and Refresh.
import { Button, Meter } from "@earendil-works/elanor-react";
import { ErrorLine, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { Limit, Plan } from "./contract.ts";
import { messages } from "./messages.ts";
import { type Pace, paceOf } from "./pace.ts";
import styles from "./usage.module.css";
import type { PlansUsage } from "./use-usage.ts";

export const useWords = () => useMessages(messages).t;
type Words = ReturnType<typeof useWords>;

/** How much a limit calls for attention: low from a quarter left, negative once it is used up. */
export const levelOf = (left: number) => (left > 25 ? "neutral" : left > 0 ? "warning" : "negative");

export function UsagePanel({ usage, refresh, pending, error }: PlansUsage) {
	const t = useWords();
	return (
		<div className={styles.panel} data-usage-panel="">
			{usage?.plans.map((plan) => (
				<section className={styles.plan} key={plan.id}>
					<div className={styles.row}>
						<strong>{t(plan.id)}</strong>
						{plan.balance === null ? (
							<span className={styles.quiet}>{plan.tier}</span>
						) : (
							<span data-level={plan.balance.empty ? "negative" : "neutral"}>
								{t("balance", plan.balance.text)}
							</span>
						)}
					</div>
					{plan.problem === null ? null : <span className={styles.quiet}>{problemText(plan, t)}</span>}
					{plan.limits.map((limit) => (
						<LimitRow key={limit.label} limit={limit} now={usage.readAt} />
					))}
				</section>
			)) ?? t("loading")}
			{usage?.plans.length === 0 ? <span className={styles.quiet}>{t("none")}</span> : null}
			<ErrorLine text={error} />
			<div className={styles.row}>
				<span className={styles.quiet}>{usage ? t("readAt", timeText(usage.readAt)) : null}</span>
				<Button hierarchy="tertiary" onClick={refresh} pending={pending}>
					{t("refresh")}
				</Button>
			</div>
		</div>
	);
}

function paceText(pace: Pace, t: Words): string {
	switch (pace.kind) {
		case "ahead":
			return t("ahead");
		case "on-pace":
			return t("onPace");
		case "runs-out":
			return t("runsOut", timeText(pace.at));
	}
}

/** A limit's name written out: "wk Fable" is "Fable (weekly)". */
function limitName(label: string, t: Words): string {
	const [length = "", model] = label.split(" ");
	const count = Number.parseInt(length, 10);
	const name =
		length === "wk"
			? t("weekly")
			: length === "mo"
				? t("monthly")
				: length.endsWith("d")
					? t("days", count)
					: t("hours", count);
	return model === undefined ? name : t("limitOf", name, model);
}

/** A limit as read at `now`; the line on its bar is where an even use would be. */
function LimitRow({ limit, now }: { readonly limit: Limit; readonly now: number }) {
	const t = useWords();
	const pace = paceOf(limit, now);
	const name = limitName(limit.label, t);
	return (
		<div>
			<div className={styles.row}>
				<span>{name}</span>
				<span>{t("left", limit.left)}</span>
			</div>
			<div className={styles.bar}>
				<Meter.Root aria-label={name} semantic={levelOf(limit.left)} value={limit.left}>
					<Meter.Track>
						<Meter.Indicator />
					</Meter.Track>
				</Meter.Root>
				{pace === undefined ? null : (
					<span aria-hidden="true" className={styles.even} style={{ insetInlineStart: `${pace.even}%` }} />
				)}
			</div>
			<div className={styles.row}>
				<span className={styles.quiet}>
					{limit.resetsAt === null ? null : t("resets", timeText(limit.resetsAt))}
				</span>
				{pace === undefined ? null : (
					<span className={styles.quiet} data-level={pace.kind === "runs-out" ? "warning" : "neutral"}>
						{paceText(pace, t)}
					</span>
				)}
			</div>
		</div>
	);
}

function problemText(plan: Plan, t: Words): string {
	switch (plan.problem) {
		case "expired":
			return t(plan.id === "claude" ? "expiredClaude" : plan.id === "codex" ? "expiredCodex" : "expiredKey");
		case "limited":
			return t("limited");
		default:
			return t("failed");
	}
}

/** The time, with the day unless it is today. */
function timeText(at: number): string {
	const date = new Date(at);
	const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
	if (date.toDateString() === new Date().toDateString()) return time;
	return `${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}, ${time}`;
}
