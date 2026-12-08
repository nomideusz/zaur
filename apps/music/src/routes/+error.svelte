<script lang="ts">
	import { browser } from '$app/env';
	import { refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import { reload } from '#lib/visit.svelte';

	const missing = $derived(page.status === 404);
	// "Internal Error" is all Kit has to say when a page's data could not be fetched at all:
	// no network, or a gateway answering for a server that is down.
	const message = $derived(
		page.error?.message === 'Internal Error' ? (browser && !navigator.onLine ? "You're offline." : "Can't reach the library.") : page.error?.message
	);
	let trying = $state(false);

	// Loads this address again in place, so what is playing keeps playing.
	async function retry() {
		trying = true;
		await reload(refreshAll);
		trying = false;
	}
</script>

<svelte:head><title>{missing ? 'Not found' : 'Something went wrong'} · Zaur Music</title></svelte:head>

<div class="page">
	<header class="page-head"><h1>{missing ? 'Not found' : 'Something went wrong'}</h1></header>
	<p class="empty-note">{message}</p>
	<div class="actions">
		{#if !missing}
			<button class="btn-tactile btn-primary tall" type="button" disabled={trying} onclick={retry}>Try again</button>
		{/if}
		<a class="btn-tactile tall" href="/">Back to Home</a>
	</div>
</div>

<style>
	/* Words where the page would start, as every empty or failed list in the suite: no picture, nothing centred. */
	.actions {
		margin-top: 18px;
	}
</style>
