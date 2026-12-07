<script lang="ts">
	import { compose } from '#lib/compose/store.svelte.ts';
	import type { ToastTone } from '#lib/compose/store.svelte.ts';

	/**
	 * A notice floats as a menu does: the surface step, a float-edge line, 7px.
	 * Its tone is a 7px dot before the words (a hue is a mark, never a bar or a
	 * fill); a plain notice has none. Then an outline action and a dismiss X.
	 */
	// A tone is a channel's solid: confirmed, needs, discard.
	const TONE: Record<ToastTone, string | null> = {
		info: null,
		success: 'var(--z-ch-confirmed-solid)',
		warning: 'var(--z-ch-needs-solid)',
		error: 'var(--z-ch-discard-solid)'
	};

	/**
	 * The dock is the other floating thing down here, and it is *persistent* —
	 * a notice must never land on it. Same store, so this costs no plumbing.
	 */
	const docked = $derived(compose.drafts.some((draft) => draft.stage === 'minimized'));
	/**
	 * A window in Focus reaches almost to the bottom edge, and on a phone every
	 * open draft is a sheet whose action bar is the bottom edge: a notice there
	 * sat on Send for as long as it stayed. In Focus it stands above the bar; on
	 * a phone, under the sheet's head.
	 */
	const focused = $derived(compose.drafts.some((draft) => draft.stage === 'maximized'));
	const writing = $derived(compose.drafts.some((draft) => draft.stage !== 'minimized'));
</script>

{#if compose.toasts.length > 0}
	<!--
		Centred, because the bottom corners are both spoken for: the sidebar's
		New message button sits bottom left (and the message list does when the
		sidebar is collapsed), the compose dock bottom right. The middle is the
		one strip of the bottom edge that nothing persistent occupies, and a
		notice that covers a message row for three seconds costs nothing.

		Above every compose panel and the popovers a panel opens (one over its
		own `z`, which climbs each time a panel is raised): Undo send is a
		notice's button, and a tall panel reaches the bottom centre.
	-->
	<div class="z-toasts absolute flex flex-col items-center gap-2" style:z-index={compose.zTop + 2} data-docked={docked} data-focused={focused} data-writing={writing}>
		{#each compose.toasts as toast (toast.id)}
			{@const tone = TONE[toast.tone ?? 'info']}
			<div
				class="flex max-w-[min(380px,calc(100vw-3rem))] items-center gap-2.5 rounded-[7px] border border-[var(--z-float-edge)] bg-[var(--z-surface)] py-2.5 pr-2 pl-3.5 max-md:max-w-none max-md:py-1.5 max-md:pr-1.5"
				role="status"
			>
				{#if tone}
					<span class="size-[7px] shrink-0 rounded-full" style:background-color={tone} aria-hidden="true"></span>
				{/if}
				<!-- On a phone the two controls are thumb-sized: Undo send is time-limited, and this is its only button. -->
				<p class="min-w-0 flex-1 text-[13px] font-medium text-[var(--z-body)] max-md:py-1.5 max-md:text-[14px]">{toast.text}</p>
				{#if toast.actionLabel}
					<button
						type="button"
						class="btn-tactile shrink-0 !h-[26px] !rounded-[5px] !px-2.5 !text-[12px] !font-semibold max-md:!h-11 max-md:!px-4 max-md:!text-[14px]"
						onclick={() => compose.runToastAction(toast.id)}
					>
						{toast.actionLabel}
					</button>
				{/if}
				<button
					type="button"
					class="z-icon-btn !size-6 max-md:!size-11"
					aria-label="Dismiss notification"
					onclick={() => compose.dismissToast(toast.id)}
				>
					<svg class="size-[11px]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
					</svg>
				</button>
			</div>
		{/each}
	</div>
{/if}

<style>
	.z-toasts {
		left: 50%;
		transform: translateX(-50%);
		/* Clear of the status line, which is 36px. */
		bottom: 46px;
		transition: bottom 160ms ease;
	}

	/* One dock row is a 44px chip on a 48px offset; sit above it. */
	.z-toasts[data-docked='true'] {
		bottom: 104px;
	}

	/* Focus: the window ends 32px from the edge and its action bar is 53px. */
	@media (min-width: 768px) {
		.z-toasts[data-focused='true'] {
			bottom: 96px;
		}
		/* With the formatting row open over the bar, above that row too (it is 41px). */
		:global(body:has([role='dialog'][aria-modal='true'][data-formatting])) .z-toasts[data-focused='true'] {
			bottom: 137px;
		}
	}

	/*
	 * A phone has no status line and no sidebar in the layout, so the notice
	 * spans the width — but the dock is a strip on the same edge there, so the
	 * same rule applies, just closer in.
	 */
	@media (max-width: 767px) {
		.z-toasts {
			left: 12px;
			right: 12px;
			transform: none;
			bottom: calc(var(--z-tabbar-h, 0px) + 12px);
			align-items: stretch;
		}

		.z-toasts[data-docked='true'] {
			bottom: calc(var(--z-tabbar-h, 0px) + 68px);
		}

		/*
		 * A sheet's bottom edge is its action bar, the formatting grid above it,
		 * and the keyboard over both: a notice goes under the sheet's head, the
		 * one place that is on screen and holds no button.
		 */
		.z-toasts[data-writing='true'] {
			top: calc(env(safe-area-inset-top, 0px) + 68px);
			bottom: auto;
		}
	}
</style>
