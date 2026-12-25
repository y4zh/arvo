<script lang="ts">
	import Icon from './Icon.svelte';

	interface Props {
		status: 'aman' | 'hilang';
		size?: 'sm' | 'md';
	}

	let { status, size = 'md' }: Props = $props();
</script>

{#if status === 'hilang'}
	<span
		class="inline-flex items-center gap-1.5 rounded-[8px] bg-lost-soft font-semibold text-lost-strong {size === 'sm'
			? 'px-2 py-0.5 text-xs'
			: 'px-2.5 py-1 text-[13px]'}"
	>
		<Icon name="alert-triangle" size={16} class="shrink-0 text-lost" />
		<span>Hilang</span>
	</span>
{:else}
	<span
		class="inline-flex items-center gap-1.5 rounded-[8px] bg-safe-soft font-semibold text-safe {size === 'sm'
			? 'px-2 py-0.5 text-xs'
			: 'px-2.5 py-1 text-[13px]'}"
	>
		<Icon name="shield-check" size={16} class="shrink-0 text-safe" />
		<span>Aman</span>
	</span>
{/if}
