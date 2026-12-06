<script lang="ts">
	import { page } from '$app/state';
	import { offered } from '#lib/features';
	import { sectionIcon, sections } from './SectionTabs.svelte';

	/**
	 * The phone's sections, along the bottom edge where the thumb already is:
	 * the same row on every screen, so changing section never goes through the
	 * folder drawer or a menu. Mail wears the mark; Settings wears the signed-in
	 * account's tile, because on a phone the settings home is the account and
	 * switching lives there. The shell leaves the row out while Mail reads a
	 * thread; it also steps aside for the keyboard.
	 */
	const shown = $derived(sections.filter((section) => offered(section.href, page.data.features)));
</script>

<nav
	class="z-tabbar grid h-14 shrink-0 border-t border-[var(--z-hairline)] bg-[var(--z-surface)] select-none md:hidden"
	aria-label="Sections"
	style="grid-template-columns: repeat({shown.length}, minmax(0, 1fr))"
>
	{#each shown as section (section.href)}
		{@const current = section.match(page.url.pathname)}
		<a
			href={section.href}
			aria-current={current ? 'page' : undefined}
			data-sveltekit-preload-data="hover"
			class="flex flex-col items-center justify-center gap-[3px] text-[12px] leading-[1.3] font-semibold {current
				? 'text-[var(--z-accent-ink)]'
				: 'text-[var(--z-muted)]'}"
			onclick={(event) => {
				// Already there: stay, rather than reload the page or drop what the URL holds.
				if (page.url.pathname === section.href) event.preventDefault();
			}}
		>
			<span class="grid h-7 w-12 place-items-center rounded-full {current ? 'bg-[var(--z-accent-soft)]' : ''}">
				{@render sectionIcon(section.href, 'size-[18px]')}
			</span>
			{section.label}
		</a>
	{/each}
</nav>

<style>
	:global(html.z-keyboard-open) .z-tabbar {
		display: none;
	}
</style>
