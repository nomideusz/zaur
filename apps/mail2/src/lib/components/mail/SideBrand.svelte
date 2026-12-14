<script lang="ts">
	import { appName, hasBird } from '#lib/brand';
	import BirdMark from '../BirdMark.svelte';
	import NavIcon from './NavIcon.svelte';

	/**
	 * The name of the place, at the head of the left column in every section:
	 * the same bird and wordmark as on the sign-in card. It is the way home (Mail).
	 */
	let { class: className = '' }: { class?: string } = $props();
</script>

<div class="flex items-center gap-2 {className}">
	<a href="/" class="z-wordmark min-w-0 flex-1" aria-label="{appName}, home" data-sveltekit-preload-data="hover">
		{#if hasBird}
			<BirdMark class="w-[24px]" />
		{:else}
			<NavIcon name="mail" class="size-[22px]" />
		{/if}
		<span>{appName}</span>
	</a>
</div>
