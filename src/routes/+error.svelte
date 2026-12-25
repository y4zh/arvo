<script lang="ts">
	import { page } from '$app/state';
	import BrandHeader from '$lib/components/BrandHeader.svelte';
	import Icon from '$lib/components/Icon.svelte';

	let isNotFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{isNotFound ? 'Halaman tidak ditemukan' : 'Terjadi kendala'} | arvo</title>
</svelte:head>

<div class="flex min-h-dvh flex-col bg-background">
	<BrandHeader backHref="/" backLabel="Kembali ke beranda" />
	<main class="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 py-12 text-center">
		<div
			class="flex h-16 w-16 items-center justify-center rounded-[16px] border border-border bg-surface text-ink-secondary"
		>
			<Icon name={isNotFound ? 'search' : 'alert-triangle'} size={24} />
		</div>
		<h1 class="mt-5 text-2xl font-bold text-ink">
			{isNotFound ? 'Halaman tidak ditemukan' : 'Terjadi kendala sementara'}
		</h1>
		<p class="mt-2 max-w-sm text-sm leading-relaxed text-ink-secondary">
			{isNotFound
				? 'Halaman yang Anda buka tidak tersedia. Kembali ke beranda untuk mencari kode barang.'
				: 'Permintaan belum dapat diproses saat ini. Silakan muat ulang atau coba beberapa saat lagi.'}
		</p>
		<a
			href="/"
			class="mt-6 inline-flex h-[52px] w-full max-w-xs items-center justify-center rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
		>
			Kembali ke beranda
		</a>
	</main>
</div>
