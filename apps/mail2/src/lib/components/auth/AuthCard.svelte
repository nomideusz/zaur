<script lang="ts">
	import type { Snippet } from 'svelte';
	import { brandName, hasBird } from '#lib/brand';
	import BirdMark from '../BirdMark.svelte';
	import NavIcon from '../mail/NavIcon.svelte';

	/**
	 * The signed-out screens' card: sign in, forgotten password, new password.
	 * The mark and wordmark with its Beta chip, the title, then the page's own
	 * content. Zaur's bird keeps its colours here; a plain deployment gets the
	 * sidebar's envelope in the ink. `below` sits under the card.
	 */
	let { title, children, below }: { title: string; children: Snippet; below?: Snippet } = $props();
</script>

<div class="z-screen flex w-full flex-col items-center justify-center-safe gap-5 overflow-y-auto bg-[var(--z-canvas)] px-4 py-6 sm:px-6 sm:py-10 text-[var(--z-ink)]">
	<div class="z-auth-card max-w-[380px] shrink-0">

		<div class="px-[22px] pt-6 pb-[22px]">
			<div class="flex items-center gap-[9px]">
				<!-- Drawn here, not fetched: the error card is also what shows when nothing can be fetched. -->
				{#if hasBird}
					<BirdMark class="w-[30px]" />
				{:else}
					<NavIcon name="mail" class="size-[22px] shrink-0" />
				{/if}
				<span class="text-[17px] font-bold tracking-[-0.025em] text-[var(--z-ink)]">{brandName}</span>
				<span class="z-chip">Beta</span>
			</div>
			<h1 class="mt-3.5 text-[22px] leading-[1.15] font-bold tracking-[-0.025em] text-[var(--z-ink)]">{title}</h1>
			{@render children()}
		</div>
	</div>

	{#if below}
		<p class="text-[13px] text-[var(--z-muted)]">{@render below()}</p>
	{/if}
</div>
