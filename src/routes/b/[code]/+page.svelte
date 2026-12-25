<script lang="ts">
	import BrandHeader from '$lib/components/BrandHeader.svelte';
	import FinderReportForm from '$lib/components/FinderReportForm.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import StatusChip from '$lib/components/StatusChip.svelte';
	import { formatIndonesianTime } from '$lib/utils/format';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	let { data, form }: Props = $props();

	let hasStickyContacts = $derived(
		data.found &&
			data.item.status === 'hilang' &&
			Boolean(data.item.contacts.whatsappUrl || data.item.contacts.instagramUrl)
	);
</script>

<svelte:head>
	{#if data.found}
		<title>{data.item.name} ({data.item.code}) | {data.appName}</title>
	{:else}
		<title>Kode tidak ditemukan | {data.appName}</title>
	{/if}
</svelte:head>

{#if data.rateLimited}
	<!-- Rate-limited state -->
	<div class="flex min-h-dvh flex-col bg-background">
		<BrandHeader backHref="/" backLabel="Kembali ke beranda" />
		<main class="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 py-12 text-center">
			<div class="flex h-16 w-16 items-center justify-center rounded-[16px] border border-border bg-surface text-lost">
				<Icon name="clock" size={24} />
			</div>
			<h1 class="mt-5 text-2xl font-bold text-ink">Terlalu banyak permintaan</h1>
			<p class="mt-2 max-w-sm text-sm leading-relaxed text-ink-secondary">
				Untuk melindungi privasi pemilik barang, pencarian kode dibatasi sementara. Coba lagi dalam
				{data.retryAfterSec} detik.
			</p>
			<a
				href="/"
				class="mt-6 inline-flex h-[52px] w-full max-w-xs items-center justify-center rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
			>
				Kembali ke beranda
			</a>
		</main>
	</div>
{:else if !data.found}
	<!-- Screen 4: Kode Tidak Ditemukan -->
	<div class="flex min-h-dvh flex-col bg-background">
		<BrandHeader backHref="/" backLabel="Kembali ke beranda" />

		<main class="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 py-14 text-center">
			<div
				class="flex h-16 w-16 items-center justify-center rounded-[16px] border border-border bg-surface text-ink-secondary"
			>
				<Icon name="search" size={24} />
			</div>

			<h1 class="mt-6 text-2xl font-bold tracking-[-0.01em] text-ink">Kode tidak ditemukan</h1>
			<p class="mt-2.5 max-w-sm text-sm leading-relaxed text-ink-secondary sm:text-base">
				Periksa lagi kode pada stiker di bawah QR, lalu coba sekali lagi.
			</p>

			{#if data.searchedCode}
				<div
					class="item-code mt-5 inline-flex items-center rounded-[8px] border border-border bg-surface px-3.5 py-2 text-sm font-bold text-ink"
				>
					{data.searchedCode}
				</div>
			{/if}

			<a
				href="/"
				class="mt-7 inline-flex h-[52px] w-full max-w-xs items-center justify-center rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
			>
				Coba lagi
			</a>
		</main>
	</div>
{:else}
	<!-- Screen 2 (Aman) & Screen 3 (Hilang) -->
	<div class="flex min-h-dvh flex-col bg-background">
		{#if data.item.status === 'hilang'}
			<!-- Topmost full-width lost banner before item details -->
			<div
				role="status"
				class="border-b border-lost/20 bg-lost-soft px-5 py-3 text-center text-sm font-bold text-lost-strong"
			>
				<div class="mx-auto flex max-w-xl items-center justify-center gap-2">
					<Icon name="alert-triangle" size={20} class="shrink-0 text-lost" />
					<span>Barang ini dilaporkan hilang</span>
				</div>
			</div>
		{/if}

		<BrandHeader backHref="/" backLabel="Kembali ke beranda">
			{#snippet right()}
				<span
					class="item-code rounded-[8px] border border-border bg-surface-muted px-2.5 py-1 text-xs font-bold text-ink"
				>
					{data.item.code}
				</span>
			{/snippet}
		</BrandHeader>

		<main class="mx-auto w-full max-w-xl flex-1 space-y-5 px-5 py-5 {hasStickyContacts ? 'pb-28' : 'pb-10'}">
			<!-- Large 4:3 product photo -->
			<div class="aspect-[4/3] w-full overflow-hidden rounded-[16px] border border-border bg-surface">
				{#if data.item.photoUrl}
					<img
						src={data.item.photoUrl}
						alt={data.item.name}
						class="h-full w-full object-cover"
					/>
				{:else}
					<div class="flex h-full w-full flex-col items-center justify-center gap-2 text-ink-secondary">
						<Icon name="package" size={24} />
						<span class="text-xs">Belum ada foto barang</span>
					</div>
				{/if}
			</div>

			<!-- Core identity & status -->
			<section class="space-y-2.5">
				<div class="flex flex-wrap items-center gap-2.5">
					<StatusChip status={data.item.status} />
					<span class="text-sm font-medium text-ink-secondary">
						Milik {data.item.ownerFirstName}
					</span>
				</div>

				<h1 class="text-2xl font-bold leading-snug tracking-[-0.01em] text-ink">
					{data.item.name}
				</h1>

				<p class="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
					{data.item.category}
				</p>

				{#if data.item.description}
					<p class="text-sm leading-relaxed text-ink-secondary sm:text-base">
						{data.item.description}
					</p>
				{/if}
			</section>

			{#if data.item.status === 'aman'}
				<!-- Screen 2: Safe privacy note (NO contact buttons, NO contact data in payload) -->
				<section
					aria-label="Informasi privasi status aman"
					class="flex items-start gap-3 rounded-[16px] border border-safe/20 bg-safe-soft/75 p-4"
				>
					<Icon name="lock" size={20} class="mt-0.5 shrink-0 text-safe" />
					<div class="space-y-1 text-sm">
						<p class="font-semibold text-safe">Kontak pemilik disembunyikan saat Aman</p>
						<p class="leading-relaxed text-ink">
							Jika barang ini tertinggal atau Anda menemukannya, titipkan info lewat formulir di
							bawah agar pemilik segera tahu.
						</p>
					</div>
				</section>

				<FinderReportForm
					heading="Titip info ke pemilik"
					helperText="Isi lokasi penemuan dan pesan singkat. Pemilik dapat langsung membaca info ini tanpa membuka nomor pribadi."
					formState={form}
				/>
			{:else}
				<!-- Screen 3: Lost details (last location + chronology) -->
				<section
					aria-label="Detail laporan hilang"
					class="space-y-4 rounded-[16px] border border-lost/25 bg-surface p-5"
				>
					<div>
						<div class="flex items-center gap-2 text-xs font-semibold tracking-wide text-lost-strong uppercase">
							<Icon name="map-pin" size={16} class="text-lost" />
							<span>Lokasi terakhir terlihat</span>
						</div>
						<p class="mt-1.5 text-base font-semibold text-ink">
							{data.item.lastLocation || 'Belum dicantumkan oleh pemilik'}
						</p>
					</div>

					{#if data.item.chronology}
						<div class="border-t border-border pt-4">
							<p class="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
								Kronologi singkat
							</p>
							<p class="mt-1.5 text-sm leading-relaxed text-ink">
								{data.item.chronology}
							</p>
						</div>
					{/if}

					<p class="flex items-center gap-1.5 border-t border-border pt-3 text-xs text-ink-secondary">
						<Icon name="clock" size={16} />
						<span>Diperbarui {formatIndonesianTime(data.item.updatedAt)}</span>
					</p>
				</section>

				<FinderReportForm
					heading="Titip info lokasi penemuan"
					helperText="Anda bisa langsung menghubungi pemilik lewat tombol di bawah, atau titipkan catatan lokasi penemuan di sini."
					formState={form}
				/>
			{/if}
		</main>

		{#if data.item.status === 'hilang' && hasStickyContacts}
			<!-- Screen 3: Sticky bottom contact bar -->
			<div
				class="sticky-bar-shadow fixed right-0 bottom-0 left-0 z-30 border-t border-border bg-surface px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
			>
				<div
					class="mx-auto grid max-w-xl gap-2.5 {data.item.contacts.whatsappUrl &&
					data.item.contacts.instagramUrl
						? 'grid-cols-2'
						: 'grid-cols-1'}"
				>
					{#if data.item.contacts.whatsappUrl}
						<a
							href={data.item.contacts.whatsappUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex h-[52px] items-center justify-center gap-2 rounded-[12px] bg-whatsapp px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-whatsapp-hover"
						>
							<Icon name="message-circle" size={20} class="shrink-0" />
							<span class="truncate">Chat WhatsApp</span>
						</a>
					{/if}

					{#if data.item.contacts.instagramUrl}
						<a
							href={data.item.contacts.instagramUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex h-[52px] items-center justify-center gap-2 rounded-[12px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
						>
							<Icon name="instagram" size={20} class="shrink-0" />
							<span class="truncate">
								{data.item.contacts.instagramHandle
									? `@${data.item.contacts.instagramHandle}`
									: 'Instagram'}
							</span>
						</a>
					{/if}
				</div>
			</div>
		{/if}
	</div>
{/if}
