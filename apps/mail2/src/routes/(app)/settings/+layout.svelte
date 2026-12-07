<script lang="ts">
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';
	import SectionShell from '#lib/components/mail/SectionShell.svelte';
	import { offered } from '#lib/features';
	import { SETTINGS_GROUPS, settingsSection } from '#lib/settings/sections';
	import { adoptAccountPrefs } from '#lib/settings.svelte.ts';
	import { getShell } from '#lib/shell.svelte.ts';
	import { prefNotSaved } from '#lib/accounts';
	import { whoami } from '../../session.remote';
	import { accountPrefs, setAccountPrefs } from '../../settings.remote';

	let { children }: { children: Snippet } = $props();

	const shell = getShell()!;
	const current = $derived(settingsSection(page.url.pathname));
	const isRoot = $derived(current.href === '/settings');

	// Landing straight on a settings page has to adopt the account's copy of the prefs.
	const who = whoami();
	const accountPrefsResource = $derived(who.current ? accountPrefs() : undefined);
	$effect(() => {
		if (!who.current || accountPrefsResource?.loading !== false) return;
		adoptAccountPrefs(accountPrefsResource.current ?? null, setAccountPrefs, prefNotSaved);
	});

	// Only the pages this server has something for (#lib/features).
	const groups = $derived(
		SETTINGS_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => offered(item.href, page.data.features)) }))
	);
</script>

<svelte:head><title>{shell.title(isRoot ? 'Settings' : `${current.label} · Settings`)}</title></svelte:head>

<!-- The pages, as Mail's sidebar lists folders: the same column and the same rows, under a caption for each group. -->
{#snippet pages()}
	{#each groups as group, index (group.label)}
		{#if index}<div class="z-seam mx-1 mt-[13px] mb-[9px]" aria-hidden="true"></div>{/if}
		<h2 class="z-caption mb-1 px-2.5">{group.label}</h2>
		<ul class="flex flex-col gap-[3px]" role="list">
			{#each group.items as item (item.href)}
				{@const on = item.href === current.href}
				<li>
					<a href={item.href} aria-current={on ? 'true' : undefined} data-sveltekit-preload-data="hover" class="z-nav-row">
						<span class="min-w-0 truncate">{item.label}</span>
					</a>
				</li>
			{/each}
		</ul>
	{/each}
{/snippet}

<SectionShell title="Settings" side={pages}>
	<!-- On touch every button, switch and field on a settings page is a fingertip tall, as the header's are (base.css); a phone's selects are 16px, under which iOS zooms the page on focus. -->
	<div class="flex min-h-0 flex-1 pointer-coarse:[&_:is(.btn-tactile,.z-segment,.z-field)]:min-h-10 pointer-coarse:[&_:is(.btn-tactile,.z-segment)]:min-w-10 max-md:[&_select]:text-base">
		<!-- Where there is no left column (a tablet, a desk with the sidebar shut) the pages keep a column of their own. A phone opens on Account, with the pages under it. -->
		<nav
			class="w-[var(--z-sidebar-width)] shrink-0 overflow-y-auto border-r border-[var(--z-hairline)] bg-[var(--z-canvas)] px-3 py-4 select-none max-md:hidden {shell.whenUnrailed}"
			aria-label="Settings"
		>
			{@render pages()}
		</nav>

		<!-- The page, set as the letter is: a column in the middle of its pane, its name at the head. -->
		<div class="@container min-h-0 min-w-0 flex-1 overflow-y-auto bg-[var(--z-surface)]">
			<div class="z-column min-h-full pb-10">
				<!-- On a phone, Account is the settings home: the profile card says what it is. -->
				<header class="z-column-head flex items-start gap-2.5 !border-b-0 {isRoot ? 'max-md:sr-only' : ''}">
					{#if !isRoot}
						<a href="/settings" class="btn-tactile mt-[-1px] !size-[30px] shrink-0 !p-0 md:hidden" aria-label="All settings">
							<svg class="size-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<path d="M10 4l-4 4 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						</a>
					{/if}
					<div class="min-w-0">
						<h1 class="z-column-title">{current.label}</h1>
						<p class="z-column-sub">{current.blurb}</p>
					</div>
				</header>

				<div class="flex flex-col gap-4 max-md:pt-4">
					{@render children()}

					<!-- A phone has no room for the side list: Account opens with it underneath, one card per group. -->
					{#if isRoot}
						{#each groups as group (group.label)}
							{@const items = group.items.filter((item) => item.href !== '/settings')}
							<section class="md:hidden" aria-label={group.label}>
								<h2 class="z-caption mb-2 px-1">{group.label}</h2>
								<ul class="z-card divide-y divide-[var(--z-hairline)] overflow-hidden" role="list">
									{#each items as item (item.href)}
										<li>
											<a href={item.href} class="flex min-h-[52px] items-center gap-3 px-4 py-2.5 active:bg-[var(--z-hover)]">
												<span class="min-w-0 flex-1">
													<span class="block text-[15px] font-medium text-[var(--z-ink)]">{item.label}</span>
													<span class="line-clamp-2 text-[12.5px] text-[var(--z-soft)]">{item.blurb}</span>
												</span>
												<svg class="size-3.5 shrink-0 text-[var(--z-faint)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
													<path d="M6 4l4 4-4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
												</svg>
											</a>
										</li>
									{/each}
								</ul>
							</section>
						{/each}
					{/if}
				</div>
			</div>
		</div>
	</div>
</SectionShell>
