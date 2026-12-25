<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	interface Props {
		backHref?: string;
		backLabel?: string;
		showLogo?: boolean;
		title?: string;
		subtitle?: string;
		right?: Snippet;
	}

	let {
		backHref,
		backLabel = 'Kembali',
		showLogo = true,
		title,
		subtitle,
		right
	}: Props = $props();
</script>

<header class="no-print sticky top-0 z-20 border-b border-border bg-surface">
	<div class="mx-auto flex h-16 max-w-xl items-center justify-between gap-3 px-5">
		<div class="flex min-w-0 items-center gap-3">
			{#if backHref}
				<a
					href={backHref}
					aria-label={backLabel}
					class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-border bg-surface text-ink transition-colors hover:bg-surface-muted"
				>
					<Icon name="arrow-left" size={20} />
				</a>
			{/if}

			{#if title}
				<div class="min-w-0">
					<p class="truncate text-base font-bold text-ink">{title}</p>
					{#if subtitle}
						<p class="item-code truncate text-xs font-semibold text-ink-secondary">{subtitle}</p>
					{/if}
				</div>
			{:else if showLogo}
				<a
					href="/"
					aria-label="Beranda arvo"
					class="inline-flex min-h-[44px] items-center rounded-[8px] py-1"
				>
					<img
						src="/logo-arvo.jpg"
						alt="arvo"
						class="h-7 w-auto object-contain"
						width="98"
						height="32"
					/>
				</a>
			{/if}
		</div>

		{#if right}
			<div class="flex shrink-0 items-center gap-2">
				{@render right()}
			</div>
		{/if}
	</div>
</header>
