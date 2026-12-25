<script lang="ts">
	import { page } from '$app/state';
	import OwnerBottomNav from '$lib/components/OwnerBottomNav.svelte';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';

	interface Props {
		data: LayoutData;
		children: Snippet;
	}

	let { data, children }: Props = $props();
	let hideBottomNav = $derived(page.url.pathname.endsWith('/label'));
</script>

<div class="min-h-dvh bg-background {hideBottomNav ? 'pb-0' : 'pb-24'} print:bg-white print:pb-0">
	{@render children()}
</div>

{#if !hideBottomNav}
	<OwnerBottomNav unreadReports={data.unreadReports} />
{/if}
