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

	let unreadCount = $derived(data.reports.filter((r) => !r.isRead).length);
</script>

<svelte:head>
	<title>Laporan penemu | {data.appName}</title>
</svelte:head>

<BrandHeader>
	{#snippet right()}
		<span class="text-xs font-semibold text-ink-secondary">Laporan</span>
	{/snippet}
</BrandHeader>

<main class="mx-auto w-full max-w-xl space-y-5 px-5 py-6">
	<div class="flex items-end justify-between gap-3">
		<div>
			<h1 class="text-2xl font-bold tracking-[-0.01em] text-ink">Laporan penemu</h1>
			<p class="mt-1 text-sm text-ink-secondary">
				Info temuan yang dikirim penemu dari halaman publik barang Anda.
			</p>
		</div>
		{#if unreadCount > 0}
			<span
				class="tabular-nums shrink-0 rounded-[8px] bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary"
			>
				{unreadCount} baru
			</span>
		{/if}
	</div>

	{#if data.reports.length === 0}
		<section class="rounded-[16px] border border-border bg-surface p-7 text-center">
			<div
				class="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-surface-muted text-ink-secondary"
			>
				<Icon name="inbox" size={24} />
			</div>
			<h2 class="mt-3 text-base font-bold text-ink">Belum ada laporan masuk</h2>
			<p class="mt-1 text-sm text-ink-secondary">
				Saat ada penemu menitipkan info lewat halaman QR barang Anda, laporannya akan muncul di sini.
			</p>
			<div class="mt-5">
				<a
					href="/dashboard"
					class="inline-flex h-[48px] items-center justify-center rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
				>
					Lihat barang saya
				</a>
			</div>
		</section>
	{:else}
		<ul class="space-y-3.5" aria-label="Daftar laporan penemu">
			{#each data.reports as report (report.id)}
				<li
					class="rounded-[16px] border bg-surface p-5 {report.isRead
						? 'border-border'
						: 'border-primary/45'}"
				>
					<div class="flex items-start justify-between gap-3">
						<div class="min-w-0">
							<a
								href={`/dashboard/barang/${encodeURIComponent(report.itemId)}`}
								class="inline-flex flex-wrap items-center gap-2 text-base font-bold text-ink hover:text-primary"
							>
								<span class="truncate">{report.itemName}</span>
								<span class="item-code text-xs font-bold text-ink-secondary">
									{report.itemCode}
								</span>
							</a>
							<div class="mt-1 flex flex-wrap items-center gap-2">
								<StatusChip status={report.itemStatus} size="sm" />
								<span class="text-xs text-ink-secondary">
									{formatIndonesianDateTime(report.createdAt)} ({formatIndonesianTime(report.createdAt)})
								</span>
							</div>
						</div>

						{#if !report.isRead}
							<span
								class="shrink-0 rounded-[8px] bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary"
							>
								Belum dibaca
							</span>
						{:else}
							<span class="shrink-0 text-xs font-medium text-ink-secondary">Sudah dibaca</span>
						{/if}
					</div>

					<div class="mt-4 space-y-2 border-t border-border pt-3.5 text-sm">
						<p class="text-xs text-ink-secondary">
							Pengirim: <strong class="text-ink">{report.finderName || 'Penemu anonim'}</strong>
						</p>
						<p class="flex items-start gap-1.5 text-sm font-semibold text-ink">
							<Icon name="map-pin" size={16} class="mt-0.5 shrink-0 text-primary" />
							<span>{report.locationFound}</span>
						</p>
						<p class="leading-relaxed text-ink-secondary">{report.message}</p>
					</div>

					{#if !report.isRead}
						<form method="POST" action="?/markRead" use:enhance class="mt-4">
							<input type="hidden" name="reportId" value={report.id} />
							<button
								type="submit"
								class="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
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
</main>
