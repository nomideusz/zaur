<script lang="ts">
	import { appName, hasBird } from '#lib/brand';
	import BirdMark from '../BirdMark.svelte';
	import NavIcon from './NavIcon.svelte';

	/**
	 * The name of the place, at the head of the left column in every section:
	 * the mark in the ink and the wordmark beside it. It is the way home (Mail).
	 */
	let { class: className = '' }: { class?: string } = $props();
</script>

<a href="/" class="z-wordmark {className}" aria-label="{appName}, home" data-sveltekit-preload-data="hover">
	{#if hasBird}
		<BirdMark mono class="w-[24px]" />
	{:else}
		<NavIcon name="mail" class="size-[22px]" />
	{/if}
	<span>{appName}</span>
</a>
