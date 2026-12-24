<script lang="ts">
	let { focused, onclick, subject = 'message', class: className = '' }: {
		focused: boolean;
		onclick: () => void;
		subject?: 'message' | 'conversation';
		class?: string;
	} = $props();
</script>

<button
	type="button"
	class="z-focus-toggle z-icon-btn hover:!bg-[var(--z-hairline)] {className}"
	aria-label={focused ? 'Leave focus' : 'Focus'}
	title={focused ? 'Leave focus (Esc)' : 'Focus: only this ' + subject}
	aria-pressed={focused}
	onpointerdown={(event) => event.stopPropagation()}
	{onclick}
>
	<svg class={subject === 'conversation' ? 'size-5' : 'size-3.5'} viewBox="0 0 16 16" fill="none" aria-hidden="true">
		{#if focused}
			<path d="M6 3.5V5a1 1 0 0 1-1 1H3.5M12.5 6H11a1 1 0 0 1-1-1V3.5M10 12.5V11a1 1 0 0 1 1-1h1.5M3.5 10H5a1 1 0 0 1 1 1v1.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
		{:else}
			<path d="M3.5 6V4.5a1 1 0 0 1 1-1H6M10 3.5h1.5a1 1 0 0 1 1 1V6M12.5 10v1.5a1 1 0 0 1-1 1H10M6 12.5H4.5a1 1 0 0 1-1-1V10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
		{/if}
	</svg>
</button>
