<script lang="ts">
	import BrandHeader from '$lib/components/BrandHeader.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import StatusChip from '$lib/components/StatusChip.svelte';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();
</script>

<svelte:head>
	<title>Barang saya | {data.appName}</title>
</svelte:head>

<BrandHeader>
	{#snippet right()}
		<span class="text-xs font-semibold text-ink-secondary">Pemilik</span>
	{/snippet}
</BrandHeader>

<main class="mx-auto w-full max-w-xl space-y-5 px-5 py-6">
	<div>
		<h1 class="text-2xl font-bold tracking-[-0.01em] text-ink">Barang saya</h1>
		<p class="mt-1 text-sm text-ink-secondary">
			Halo {data.owner.displayName}, pantau status dan label QR barang pribadi Anda di sini.
		</p>
	</div>

	<!-- Summary counts: Total, Aman, Hilang -->
	<section aria-label="Ringkasan status barang" class="grid grid-cols-3 gap-2.5">
		<div class="rounded-[16px] border border-border bg-surface p-4">
			<p class="text-xs font-semibold text-ink-secondary">Total</p>
			<p class="tabular-nums mt-1 text-2xl font-bold text-ink">{data.counts.total}</p>
		</div>
		<div class="rounded-[16px] border border-border bg-surface p-4">
			<p class="text-xs font-semibold text-safe">Aman</p>
			<p class="tabular-nums mt-1 text-2xl font-bold text-safe">{data.counts.aman}</p>
		</div>
		<div
			class="rounded-[16px] border p-4 {data.counts.hilang > 0
				? 'border-lost/30 bg-lost-soft/70'
				: 'border-border bg-surface'}"
		>
			<p class="text-xs font-semibold text-lost-strong">Hilang</p>
			<p class="tabular-nums mt-1 text-2xl font-bold text-lost-strong">{data.counts.hilang}</p>
		</div>
	</section>

	<!-- Search by name or code -->
	<search class="block">
		<form method="GET" action="/dashboard" class="flex gap-2">
			<div class="relative flex-1">
				<label for="dashboard-search" class="sr-only">Cari nama atau kode barang</label>
				<span class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-secondary">
					<Icon name="search" size={16} />
				</span>
				<input
					id="dashboard-search"
					name="q"
					type="search"
					value={data.q}
					spellcheck="false"
					enterkeyhint="search"
					placeholder="Cari nama atau kode (misal ARV-7K2M)"
					class="h-[48px] w-full rounded-[12px] border border-border bg-surface pr-4 pl-10 text-sm text-ink placeholder:text-ink-secondary/70 focus:border-primary"
				/>
			</div>
			<button
				type="submit"
				class="inline-flex h-[48px] shrink-0 items-center justify-center rounded-[12px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
			>
				Cari
			</button>
		</form>
		{#if data.q}
			<div class="mt-2 flex items-center justify-between text-xs text-ink-secondary">
				<span>Hasil pencarian untuk "{data.q}" ({data.items.length})</span>
				<a href="/dashboard" class="font-semibold text-primary hover:underline">Reset</a>
			</div>
		{/if}
	</search>

	<!-- Item list -->
	{#if data.items.length === 0}
		<section class="rounded-[16px] border border-border bg-surface p-7 text-center">
			<div
				class="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-surface-muted text-ink-secondary"
			>
				<Icon name={data.q ? 'search' : 'package'} size={24} />
			</div>
			<h2 class="mt-3 text-base font-bold text-ink">
				{data.q ? 'Barang tidak ditemukan' : 'Belum ada barang terdaftar'}
			</h2>
			<p class="mt-1 text-sm text-ink-secondary">
				{data.q
					? 'Coba kata kunci atau kode lain, atau tampilkan semua barang.'
					: 'Tambahkan barang pertama Anda untuk membuat kode dan stiker QR siap cetak.'}
			</p>
			<div class="mt-5">
				{#if data.q}
					<a
						href="/dashboard"
						class="inline-flex h-[48px] items-center justify-center rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
					>
						Tampilkan semua barang
					</a>
				{:else}
					<a
						href="/dashboard/barang/baru"
						class="inline-flex h-[48px] items-center justify-center gap-2 rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
					>
						<Icon name="plus" size={16} />
						<span>Tambah barang</span>
					</a>
				{/if}
			</div>
		</section>
	{:else}
		<ul class="space-y-3" aria-label="Daftar barang pemilik">
			{#each data.items as item (item.id)}
				<li>
					<a
						href={`/dashboard/barang/${encodeURIComponent(item.id)}`}
						class="flex items-center gap-3.5 rounded-[16px] border border-border bg-surface p-3.5 transition-colors hover:border-primary/50"
					>
						<div
							class="h-16 w-16 shrink-0 overflow-hidden rounded-[12px] border border-border bg-surface-muted"
						>
							{#if item.photoUrl}
								<img
									src={item.photoUrl}
									alt={item.name}
									loading="lazy"
									class="h-full w-full object-cover"
								/>
							{:else}
								<div class="flex h-full w-full items-center justify-center text-ink-secondary">
									<Icon name="package" size={20} />
								</div>
							{/if}
						</div>

						<div class="min-w-0 flex-1">
							<p class="truncate text-base font-bold text-ink">{item.name}</p>
							<p class="item-code mt-0.5 text-xs font-bold text-ink-secondary">{item.code}</p>
							<div class="mt-1.5 flex items-center gap-2">
								<StatusChip status={item.status} size="sm" />
								<span class="truncate text-xs text-ink-secondary">{item.category}</span>
							</div>
						</div>

						<div class="flex shrink-0 items-center gap-1.5 text-ink-secondary">
							<span
								class="flex h-9 w-9 items-center justify-center rounded-[10px] bg-surface-muted text-ink"
								aria-hidden="true"
							>
								<Icon name="qr-code" size={16} />
							</span>
							<Icon name="chevron-right" size={20} />
						</div>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</main>
