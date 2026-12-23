// The current model's plan in the composer's bottom row, beside the context: a ring (what is left of the 5h
// limit) and the 5h and weekly limits. A press opens every plan. Nothing for a model whose plan can't be read here.
import { ConversationChoice } from "@earendil-works/pi-roam/v1/sessions";
import { Popover, useCommand, useHeld, usePopup } from "@earendil-works/pi-roam/v1/web";
import { useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { Fragment, useEffect, useEffectEvent } from "react";
import type { Plan } from "./contract.ts";
import { openPopover, ShowUsage } from "./show-usage.ts";
import styles from "./usage.module.css";
import { levelOf, UsagePanel, useWords } from "./usage-panel.tsx";
import { useUsage } from "./use-usage.ts";

const CHOICE = ["model"] as const;

export function UsageFigure({ where }: ComposerButtonProps) {
	const { session, conversation } = where;
	const at = session === undefined || conversation === undefined ? undefined : { session, conversation };
	const choice = useHeld(ConversationChoice, at, CHOICE);
	const models = useSessionModels(session, "own");
	const provider = choice.kind === "ready" ? choice.held.data.model?.provider : undefined;
	const name =
		models.kind === "ready" ? models.rows.find((row) => row.provider === provider)?.providerName : undefined;
	const id = planOf(name);
	const model = choice.kind === "ready" ? choice.held.data.model?.model : undefined;
	return id === undefined ? null : <Figure id={id} model={model ?? ""} />;
}

/** The plan behind a model provider, by its name: its own login's, never a reseller's of the same models. */
function planOf(provider: string | undefined): Plan["id"] | undefined {
	if (provider === undefined) return undefined;
	if (/^anthropic\b/i.test(provider)) return "claude";
	if (/^deepseek\b/i.test(provider)) return "deepseek";
	if (/^z\.ai\b/i.test(provider) && !/\bcn\b/i.test(provider)) return "zai";
	return /^(openai|chatgpt)\b/i.test(provider) && !/azure/i.test(provider) ? "codex" : undefined;
}

/** Whether a limit counts for model `model`: the 5h and weekly ones, and one of its own ("wk Fable"). */
function countsFor(label: string, model: string): boolean {
	const [length, own] = label.split(" ");
	return own === undefined ? length === "5h" || length === "wk" : model.toLowerCase().includes(own.toLowerCase());
}

/** A limit's short name: a model's own by the model. */
const shortName = (label: string) => label.split(" ")[1] ?? label;

function Figure({ id, model }: { readonly id: Plan["id"]; readonly model: string }) {
	const t = useWords();
	const state = useUsage();
	const popup = usePopup();
	const plan = state.usage?.plans.find((each) => each.id === id);
	useCommand(ShowUsage, plan === undefined ? undefined : () => popup.onOpenChange(!popup.open));
	const { open, onOpenChange } = popup;
	// What shows as it opens may be minutes old.
	const refreshed = useEffectEvent(() => state.refresh());
	useEffect(() => {
		if (open) refreshed();
	}, [open]);
	useEffect(() => {
		if (!open) return;
		const close = () => onOpenChange(false);
		openPopover.close = close;
		return () => {
			if (openPopover.close === close) openPopover.close = undefined;
		};
	}, [open, onOpenChange]);
	if (plan === undefined) return null;
	const shown = plan.limits.filter(({ label }) => countsFor(label, model));
	const { balance } = plan;
	const text = balance?.text ?? shown.map(({ label, left }) => t("figure", shortName(label), left)).join(" · ");
	const session = plan.limits.find(({ label }) => label === "5h")?.left;
	return (
		<Popover.Root popup={popup}>
			<Popover.Trigger
				aria-label={t("figureName", t(id), text || "–")}
				className={styles.figure}
				data-usage-figure={id}
			>
				{balance === null ? <Ring left={session} /> : null}
				<span className={balance === null ? styles.numbers : styles.balance}>
					{balance !== null ? (
						<span data-level={balance.empty ? "negative" : "neutral"}>{balance.text}</span>
					) : shown.length === 0 ? (
						"–"
					) : (
						shown.map(({ label, left }, index) => (
							<Fragment key={label}>
								{index === 0 ? null : " · "}
								<span data-level={levelOf(left)}>{t("figure", shortName(label), left)}</span>
							</Fragment>
						))
					)}
				</span>
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Positioner align="end" side="top" sideOffset={4}>
					<Popover.Popup>
						<Popover.Title>{t("title")}</Popover.Title>
						<UsagePanel {...state} />
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}

/** A ring as full as what is left; empty when that isn't known. */
function Ring({ left }: { readonly left: number | undefined }) {
	return (
		<svg
			aria-hidden="true"
			className={styles.ring}
			data-level={left === undefined ? "none" : levelOf(left)}
			viewBox="0 0 16 16"
		>
			<circle className={styles.track} cx="8" cy="8" r="6" />
			{left === undefined || left === 0 ? null : (
				<circle className={styles.arc} cx="8" cy="8" pathLength={100} r="6" strokeDasharray={`${left} 100`} />
			)}
		</svg>
	);
}
