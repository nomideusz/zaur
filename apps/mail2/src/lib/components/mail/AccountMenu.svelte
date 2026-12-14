<script lang="ts">
	import { goto } from '$app/navigation';
	import { Menu } from '@ark-ui/svelte/menu';
	import { Portal } from '@ark-ui/svelte/portal';
	import { signOutAll, signOutOf, switchTo } from '#lib/accounts';
	import { whoami } from '../../../routes/session.remote';
	import NavIcon from './NavIcon.svelte';

	/**
	 * The person's identity tile and the menu behind it — who is signed in, the
	 * session's other accounts, the way to Settings and the way out.
	 *
	 * It reads the session itself and runs its own commands, because it sits in
	 * four headers (Mail, Contacts, Calendar, Settings) and threading an account
	 * plus three callbacks through each of them is how the tile came to exist on
	 * one page only. Nothing about it is mail-specific. On a phone it is the last
	 * row of the drawer.
	 *
	 * A person is their name and address here, never a coloured tile: the
	 * header's trigger is a plain glyph, the sidebar's is the address in the mono.
	 */
	/** `row`: the sidebar's foot, where the trigger is the address itself and the menu opens upward. */
	let { class: className = '', row = false }: { class?: string; row?: boolean } = $props();

	const who = whoami();
	const session = $derived(who.current ?? null);
	const others = $derived((session?.accounts ?? []).filter((account) => !account.active));

	let failed = $state<string | null>(null);

	async function use(key: string) {
		failed = null;
		await switchTo(key).catch(() => (failed = 'Could not switch accounts.'));
	}

	async function signOutThis() {
		if (!session) return;
		failed = null;
		await signOutOf(session.key).catch(() => (failed = 'Could not sign out.'));
	}
</script>

{#if session}
	<Menu.Root positioning={{ placement: row ? 'top-start' : 'bottom-end', gutter: 8, overflowPadding: 12 }} lazyMount unmountOnExit>
		{#if row}
			<Menu.Trigger class="z-account-row {className}" aria-label="Account: {session.username}" title={session.username}>
				<span class="z-mono min-w-0 flex-1 truncate">{session.username}</span>
				<svg class="size-3 shrink-0" viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="M5 6.5L8 3.5l3 3M5 9.5l3 3 3-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
				</svg>
			</Menu.Trigger>
		{:else}
			<Menu.Trigger class="z-icon-btn !size-8 {className}" aria-label="Account: {session.username}" title={session.username}>
				<NavIcon name="account" class="size-[18px]" />
			</Menu.Trigger>
		{/if}
		<Portal>
			<Menu.Positioner>
				<Menu.Content class="z-menu z-40 w-60">
					<div class="mb-1 border-b border-[var(--z-hairline)] px-[9px] pt-1 pb-2.5">
						<span class="block truncate text-[14px] font-semibold text-[var(--z-ink)]">
							{session.displayName ?? session.username}
						</span>
						{#if session.displayName}
							<span class="z-mono block truncate text-[12px] text-[var(--z-muted)]">{session.username}</span>
						{/if}
					</div>

					{#if failed}
						<p class="mb-1 px-2 text-[12px] text-[var(--z-ch-discard-ink)]" role="alert">{failed}</p>
					{/if}

					<!-- Other accounts in this session: one click makes it the active one. -->
					{#each others as other (other.key)}
						<Menu.Item
							value="account:{other.key}"
							class="z-menu-item !h-auto !py-1.5"
							onSelect={() => void use(other.key)}
						>
							<span class="min-w-0">
								<span class="block truncate text-[13px] text-[var(--z-ink)]">
									{other.displayName ?? other.username}
								</span>
								<span class="z-mono block truncate text-[12px] text-[var(--z-muted)]">{other.username}</span>
							</span>
						</Menu.Item>
					{/each}
					<Menu.Item value="add-account" class="z-menu-item" onSelect={() => goto('/signin?mode=add')}>
						Add account
					</Menu.Item>

					<div class="my-1 h-px bg-[var(--z-hairline)]" aria-hidden="true"></div>
					<Menu.Item value="settings" class="z-menu-item" onSelect={() => goto('/settings')}>Settings</Menu.Item>

					{#if others.length > 0}
						<Menu.Item
							value="signout-account"
							class="z-menu-item !text-[var(--z-danger)] data-highlighted:!bg-[var(--z-ch-discard-hover)]"
							onSelect={() => void signOutThis()}
						>
							Sign out of this account
						</Menu.Item>
					{/if}
					<Menu.Item
						value="signout"
						class="z-menu-item !text-[var(--z-danger)] data-highlighted:!bg-[var(--z-ch-discard-hover)]"
						onSelect={signOutAll}
					>
						{others.length > 0 ? 'Sign out of all accounts' : 'Sign out'}
					</Menu.Item>
				</Menu.Content>
			</Menu.Positioner>
		</Portal>
	</Menu.Root>
{:else}
	<!-- The tile's place is kept while the session loads, so the tabs beside it do not shift when it arrives. -->
	<span class="size-[30px] shrink-0 {className}" aria-hidden="true"></span>
{/if}

<style>
	/* The sidebar's foot: whose mail this is, in the mono, and the way to another account or out. */
	:global(.z-account-row) {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		height: 29px;
		padding: 0 8px 0 10px;
		border-radius: 5px;
		font-size: 12px;
		color: var(--z-muted);
		text-align: left;
		transition:
			background-color 120ms ease,
			color 120ms ease;
	}

	@media (max-width: 767px) {
		:global(.z-account-row) {
			height: 44px;
			font-size: 14px;
		}
	}

	:global(.z-account-row:hover),
	:global(.z-account-row[data-state='open']) {
		background: color-mix(in oklab, var(--z-ink) 5%, transparent);
		color: var(--z-ink);
	}
</style>
