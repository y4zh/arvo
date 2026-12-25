<script lang="ts">
	import { enhance } from '$app/forms';
	import BrandHeader from '$lib/components/BrandHeader.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import StatusChip from '$lib/components/StatusChip.svelte';
	import { formatIndonesianDateTime, formatIndonesianTime } from '$lib/utils/format';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	let copied = $state(false);
	let toggling = $state(false);

	async function copyPublicLink() {
		try {
			await navigator.clipboard.writeText(data.publicQrUrl);
			copied = true;
			setTimeout(() => {
				copied = false;
			}, 2500);
		} catch {
			// Fallback if clipboard API is unavailable
		}
	}
</script>

<svelte:head>
	<title>{data.item.name} ({data.item.code}) | {data.appName}</title>
</svelte:head>

<BrandHeader
	backHref="/dashboard"
	backLabel="Kembali ke daftar barang"
	title="Detail barang"
	subtitle={data.item.code}
>
	{#snippet right()}
		<a
			href={`/dashboard/barang/${encodeURIComponent(data.item.id)}/ubah`}
			class="inline-flex min-h-[44px] items-center rounded-[12px] px-3 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft"
		>
			Ubah
		</a>
	{/snippet}
</BrandHeader>

<main class="mx-auto w-full max-w-xl space-y-5 px-5 py-6">
	<!-- Summary card -->
	<section class="flex items-start gap-4 rounded-[16px] border border-border bg-surface p-4">
		<div
			class="h-20 w-20 shrink-0 overflow-hidden rounded-[12px] border border-border bg-surface-muted"
		>
			{#if data.item.photoUrl}
				<img src={data.item.photoUrl} alt={data.item.name} class="h-full w-full object-cover" />
			{:else}
				<div class="flex h-full w-full items-center justify-center text-ink-secondary">
					<Icon name="package" size={24} />
				</div>
			{/if}
		</div>

		<div class="min-w-0 flex-1">
			<div class="flex flex-wrap items-center gap-2">
				<StatusChip status={data.item.status} size="sm" />
				<span class="text-xs font-medium text-ink-secondary">{data.item.category}</span>
			</div>
			<h1 class="mt-1.5 text-lg font-bold leading-snug text-ink">{data.item.name}</h1>
			<p class="item-code mt-0.5 text-xs font-bold text-ink-secondary">{data.item.code}</p>
			{#if data.item.description}
				<p class="mt-2 text-xs leading-relaxed text-ink-secondary">{data.item.description}</p>
			{/if}
		</div>
	</section>

	<!-- Status control & public finder page link card -->
	<section class="space-y-4 rounded-[16px] border border-border bg-surface p-5">
		<div class="flex items-start justify-between gap-3">
			<div>
				<h2 class="text-base font-bold text-ink">Status privasi saat ini</h2>
				{#if data.item.status === 'aman'}
					<p class="mt-1 text-sm leading-relaxed text-ink-secondary">
						Kontak WhatsApp dan Instagram Anda tersembunyi di halaman penemu.
					</p>
				{:else}
					<p class="mt-1 text-sm leading-relaxed text-lost-strong">
						Barang tampil di daftar publik Hilang dan tombol kontak yang aktif terbuka untuk penemu.
					</p>
				{/if}
			</div>
		</div>

		{#if data.item.status === 'hilang' && data.item.lastLocation}
			<div class="border-t border-border pt-3 text-sm">
				<p class="text-xs font-semibold text-ink-secondary">Lokasi terakhir terlihat</p>
				<p class="mt-0.5 font-medium text-ink">{data.item.lastLocation}</p>
				{#if data.item.chronology}
					<p class="mt-1.5 text-xs leading-relaxed text-ink-secondary">{data.item.chronology}</p>
				{/if}
			</div>
		{/if}

		<div class="flex flex-col gap-2.5 pt-1 sm:flex-row">
			{#if data.item.status === 'hilang'}
				<form
					method="POST"
					action="?/toggleStatus"
					class="flex-1"
					use:enhance={() => {
						toggling = true;
						return async ({ update }) => {
							await update();
							toggling = false;
						};
					}}
				>
					<input type="hidden" name="status" value="aman" />
					<button
						type="submit"
						disabled={toggling}
						class="inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-[12px] bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
					>
						<Icon name="shield-check" size={16} />
						<span>{toggling ? 'Menyimpan...' : 'Tandai sebagai Aman'}</span>
					</button>
				</form>
			{:else}
				<a
					href={`/dashboard/barang/${encodeURIComponent(data.item.id)}/ubah?status=hilang`}
					class="inline-flex h-[48px] flex-1 items-center justify-center gap-2 rounded-[12px] bg-lost px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-lost-strong"
				>
					<Icon name="alert-triangle" size={16} />
					<span>Tandai sebagai Hilang</span>
				</a>
			{/if}

			<a
				href={`/b/${encodeURIComponent(data.item.code)}`}
				class="inline-flex h-[48px] items-center justify-center gap-2 rounded-[12px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
			>
				<Icon name="external-link" size={16} />
				<span>Halaman penemu</span>
			</a>
		</div>

		<div class="flex items-center justify-between gap-2 border-t border-border pt-3">
			<span class="truncate text-xs font-medium text-ink-secondary">{data.publicQrUrl}</span>
			<button
				type="button"
				onclick={copyPublicLink}
				class="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[10px] border border-border bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
			>
				<Icon name={copied ? 'check' : 'copy'} size={16} class={copied ? 'text-safe' : ''} />
				<span>{copied ? 'Tautan disalin' : 'Salin tautan'}</span>
			</button>
		</div>
	</section>

	<!-- Screen 8: Large QR preview & label downloads -->
	<section class="rounded-[16px] border border-border bg-surface p-5 text-center">
		<h2 class="text-base font-bold text-ink">Stiker QR barang</h2>
		<p class="mt-1 text-xs text-ink-secondary">
			Tempel label ini di barang. Penemu cukup memindai QR tanpa perlu login.
		</p>

		<div class="mx-auto mt-4 flex max-w-[232px] flex-col items-center bg-white py-2">
			<div class="h-44 w-44" aria-label={`Kode QR untuk ${data.item.code}`}>
				{@html data.qrSvg}
			</div>
			<p class="item-code mt-2 text-base font-bold text-ink">{data.item.code}</p>
			<p class="mt-1 text-xs font-semibold text-ink">Scan jika menemukan barang ini</p>
			<p class="mt-0.5 text-xs font-semibold text-primary">{data.appDomain}</p>
		</div>

		<div class="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
			<a
				href={`/api/owner/items/${encodeURIComponent(data.item.id)}/label?size=3x3&download=1`}
				download={`arvo-label-${data.item.code.toLowerCase()}-3x3.svg`}
				class="inline-flex h-[52px] items-center justify-center gap-2 rounded-[12px] bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
			>
				<Icon name="download" size={16} />
				<span>Unduh label 3x3 cm</span>
			</a>

			<a
				href={`/api/owner/items/${encodeURIComponent(data.item.id)}/label?size=5x5&download=1`}
				download={`arvo-label-${data.item.code.toLowerCase()}-5x5.svg`}
				class="inline-flex h-[52px] items-center justify-center gap-2 rounded-[12px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
			>
				<Icon name="download" size={16} />
				<span>Unduh label 5x5 cm</span>
			</a>
		</div>

		<a
			href={`/dashboard/barang/${encodeURIComponent(data.item.id)}/label`}
			class="mt-2.5 inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-[12px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
		>
			<Icon name="printer" size={16} />
			<span>Lembar cetak 6 stiker A4</span>
		</a>
	</section>

	<!-- Incoming reports for this item -->
	<section aria-labelledby="item-reports-heading" class="space-y-3">
		<div class="flex items-center justify-between">
			<h2 id="item-reports-heading" class="text-base font-bold text-ink">Laporan penemu</h2>
			<span class="tabular-nums text-xs font-semibold text-ink-secondary">
				{data.reports.length} laporan
			</span>
		</div>

		{#if data.reports.length === 0}
			<div class="rounded-[16px] border border-border bg-surface p-5 text-center">
				<p class="text-sm font-semibold text-ink">Belum ada laporan masuk</p>
				<p class="mt-1 text-xs text-ink-secondary">
					Info yang dititipkan penemu di halaman barang akan tampil di sini.
				</p>
			</div>
		{:else}
			<ul class="space-y-3">
				{#each data.reports as report (report.id)}
					<li
						class="rounded-[16px] border bg-surface p-4 {report.isRead
							? 'border-border'
							: 'border-primary/40'}"
					>
						<div class="flex items-start justify-between gap-2">
							<div>
								<p class="text-sm font-bold text-ink">
									{report.finderName || 'Penemu anonim'}
								</p>
								<p class="mt-0.5 text-xs text-ink-secondary">
									{formatIndonesianDateTime(report.createdAt)} ({formatIndonesianTime(report.createdAt)})
								</p>
							</div>
							{#if !report.isRead}
								<span
									class="rounded-[8px] bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary"
								>
									Baru
								</span>
							{/if}
						</div>

						<p class="mt-3 flex items-start gap-1.5 text-xs font-semibold text-ink">
							<Icon name="map-pin" size={16} class="mt-0.5 shrink-0 text-primary" />
							<span>{report.locationFound}</span>
						</p>
						<p class="mt-1.5 text-sm leading-relaxed text-ink-secondary">{report.message}</p>

						{#if !report.isRead}
							<form method="POST" action="?/markRead" use:enhance class="mt-3">
								<input type="hidden" name="reportId" value={report.id} />
								<button
									type="submit"
									class="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-border bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
								>
									<Icon name="check" size={16} />
									<span>Tandai sudah dibaca</span>
								</button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</main>
