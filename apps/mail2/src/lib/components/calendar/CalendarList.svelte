<script lang="ts">
	import type { Calendar } from '@zaur/mail-core';

	/**
	 * The calendars, in the three groups a person actually holds them in:
	 * their own, the ones another party is attached to, and the ones they can
	 * only read. The checkbox wears the calendar's colour (`--z-check`), so the
	 * swatch and the switch are one control rather than two things to line up.
	 * Each row's settings — name, colour, sharing, deleting — open in the rail.
	 */
	let {
		calendars,
		primaryAccountId,
		onToggle,
		onEdit,
		onAdd,
		onImport,
		adding = false,
		flat = false
	}: {
		calendars: Calendar[];
		primaryAccountId: string | null;
		onToggle: (calendar: Calendar, visible: boolean) => void;
		onEdit: (calendar: Calendar) => void;
		onAdd: (name: string) => void;
		/** Opens importing a file or subscribing by link. */
		onImport?: () => void;
		adding?: boolean;
		/** In the left column, which scrolls and pads for it: rows only, the way Mail's folders are. */
		flat?: boolean;
	} = $props();

	function writable(calendar: Calendar): boolean {
		return calendar.myRights.mayWriteAll || calendar.myRights.mayWriteOwn;
	}

	const groups = $derived(
		[
			{
				label: 'Your calendars',
				items: calendars.filter(
					(calendar) =>
						writable(calendar) &&
						!calendar.shareWith &&
						(!primaryAccountId || !calendar.accountId || calendar.accountId === primaryAccountId)
				)
			},
			{
				label: 'Shared calendars',
				items: calendars.filter(
					(calendar) =>
						writable(calendar) &&
						(!!calendar.shareWith ||
							(!!primaryAccountId && !!calendar.accountId && calendar.accountId !== primaryAccountId))
				)
			},
			{ label: 'Read-only calendars', items: calendars.filter((calendar) => !writable(calendar)) }
		].filter((group) => group.items.length > 0)
	);

	let name = $state('');
</script>

<div class={flat ? '' : 'flex-1 overflow-y-auto px-3 py-4'}>
	{#each groups as group (group.label)}
		{#if group !== groups[0]}<div class="z-seam mx-1 mt-[13px] mb-[9px]" aria-hidden="true"></div>{/if}
		<h2 class="z-caption mb-1 px-2.5">{group.label}</h2>
		<ul class="flex flex-col gap-[3px]" role="list">
			{#each group.items as calendar (calendar.accountId + calendar.id)}
				<!-- A sidebar row whose glyph is its switch: the box wears the calendar's colour, and ticks it into the grid. -->
				<li class="z-cal-row group">
					<label class="flex min-w-0 flex-1 cursor-pointer items-center gap-[11px] py-[4px] pl-[10px]" style:--z-check={calendar.color}>
						<input
							type="checkbox"
							class="z-check"
							checked={calendar.isVisible}
							onchange={(changed) => onToggle(calendar, changed.currentTarget.checked)}
						/>
						<!-- Two lines before it gives up: "Holidays in United States" is read, not guessed. -->
						<span class="min-w-0 line-clamp-2 break-words" title={calendar.name}>{calendar.name}</span>
					</label>
					{#if calendar.isDefault}<span class="mr-2 shrink-0 text-[12.5px] text-[var(--z-soft)] group-hover:hidden group-focus-within:hidden pointer-coarse:hidden" title="New events go here">default</span>{/if}
					<!-- Shown on hover where there is one; a finger has no hover, so it stays. -->
					<button
						type="button"
						class="z-icon-btn mr-[3px] hidden shrink-0 group-hover:flex group-focus-within:flex pointer-coarse:flex"
						aria-label="Settings for {calendar.name}"
						title="Name, colour, sharing"
						onclick={() => onEdit(calendar)}
					>
						<svg class="size-3.5" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3.5" cy="8" r="1.25" /><circle cx="8" cy="8" r="1.25" /><circle cx="12.5" cy="8" r="1.25" /></svg>
					</button>
				</li>
			{/each}
		</ul>
	{/each}

	<div class="z-seam mx-1 mt-[13px] mb-[9px]" aria-hidden="true"></div>
	<form
		class="flex items-center gap-1.5 px-[3px]"
		onsubmit={(submitted) => {
			submitted.preventDefault();
			if (!name.trim()) return;
			onAdd(name.trim());
			name = '';
		}}
	>
		<input class="z-field !h-[29px] min-w-0 flex-1" placeholder="New calendar" aria-label="New calendar" bind:value={name} maxlength="200" />
		{#if name.trim()}
			<button type="submit" class="btn-tactile !h-[29px] shrink-0" disabled={adding}>Add</button>
		{/if}
	</form>
	{#if onImport}
		<button type="button" class="z-nav-row mt-[3px] !text-[var(--z-muted)]" onclick={onImport}>Import or subscribe…</button>
	{/if}
</div>

<style>
	.z-cal-row {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 29px;
		border-radius: 5px;
		font-size: 14px;
		line-height: 1.5;
		color: var(--z-ink);
		transition: background-color 120ms ease;
	}

	@media (hover: hover) {
		.z-cal-row:hover {
			background: color-mix(in oklab, var(--z-ink) 5%, transparent);
		}
	}

	@media (max-width: 767px) {
		.z-cal-row {
			min-height: 44px;
			font-size: 16px;
		}
	}
</style>
