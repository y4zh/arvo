<script lang="ts">
	import BrandHeader from '$lib/components/BrandHeader.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	let selectedSize = $state<'3x3' | '5x5'>('3x3');
	const stickerIndices = [0, 1, 2, 3, 4, 5];

	let sheetDownloadUrl = $derived(
		`/api/owner/items/${encodeURIComponent(data.item.id)}/label?size=${selectedSize}&sheet=1&download=1`
	);
	let singleDownloadUrl = $derived(
		`/api/owner/items/${encodeURIComponent(data.item.id)}/label?size=${selectedSize}&download=1`
	);
</script>

<svelte:head>
	<title>Lembar stiker {data.item.code} | {data.appName}</title>
</svelte:head>

<BrandHeader
	backHref={`/dashboard/barang/${encodeURIComponent(data.item.id)}`}
	backLabel="Kembali ke detail barang"
	title="Lembar stiker cetak"
	subtitle={data.item.code}
/>

<main class="mx-auto w-full max-w-xl space-y-5 px-5 py-6 pb-40 print:max-w-none print:p-0">
	<!-- Size selector (3x3 cm vs 5x5 cm) -->
	<section class="no-print space-y-3 rounded-[16px] border border-border bg-surface p-4">
		<div class="grid grid-cols-2 gap-1.5 rounded-[12px] border border-border bg-surface-muted p-1">
			<button
				type="button"
				aria-pressed={selectedSize === '3x3'}
				onclick={() => (selectedSize = '3x3')}
				class="min-h-[44px] rounded-[10px] px-3 text-sm font-semibold transition-colors {selectedSize ===
				'3x3'
					? 'bg-surface text-primary ring-1 ring-primary/30'
					: 'text-ink-secondary hover:text-ink'}"
			>
				Kecil 3x3 cm
			</button>
			<button
				type="button"
				aria-pressed={selectedSize === '5x5'}
				onclick={() => (selectedSize = '5x5')}
				class="min-h-[44px] rounded-[10px] px-3 text-sm font-semibold transition-colors {selectedSize ===
				'5x5'
					? 'bg-surface text-primary ring-1 ring-primary/30'
					: 'text-ink-secondary hover:text-ink'}"
			>
				Sedang 5x5 cm
			</button>
		</div>

		<p class="text-xs leading-relaxed text-ink-secondary">
			6 label siap potong pada kertas A4 dengan garis potong putus-putus. Ukuran
			<strong>{selectedSize === '3x3' ? '3x3 cm' : '5x5 cm'}</strong> cocok untuk
			{selectedSize === '3x3'
				? 'kunci motor, dompet, dan barang kecil.'
				: 'botol minum, tas, dan permukaan lebih lebar.'}
		</p>
	</section>

	<!-- Printable A4 preview grid (2 columns x 3 rows = 6 labels) -->
	<section
		aria-label="Pratinjau 6 label stiker siap potong A4"
		class="rounded-[16px] border border-border bg-white p-5 print:border-0 print:p-0"
	>
		<div class="mb-4 text-center">
			<p class="text-xs font-bold text-ink">{data.item.name} ({data.item.code})</p>
			<p class="text-[11px] text-ink-secondary">
				Lembar A4 | 6 label ukuran {selectedSize === '3x3' ? '3x3 cm' : '5x5 cm'} | Cetak skala 100%
			</p>
		</div>

		<div
			class="mx-auto grid grid-cols-2 justify-items-center gap-4 print:gap-[10mm]"
			style={selectedSize === '3x3' ? 'max-width: 340px;' : 'max-width: 440px;'}
		>
			{#each stickerIndices as idx (idx)}
				<div
					class="flex flex-col items-center justify-center rounded-[8px] border border-dashed border-ink-secondary/60 bg-white text-center {selectedSize ===
					'3x3'
						? 'w-[146px] p-2.5 print:h-[30mm] print:w-[30mm] print:p-[1.8mm]'
						: 'w-full max-w-[200px] p-3.5 print:h-[50mm] print:w-[50mm] print:p-[3mm]'}"
				>
					<div
						class="aspect-square bg-white {selectedSize === '3x3'
							? 'w-[96px] print:w-[18.5mm]'
							: 'w-[132px] print:w-[31mm]'}"
					>
						{@html data.qrSvg}
					</div>
					<p
						class="item-code mt-1.5 font-bold text-ink {selectedSize === '3x3'
							? 'text-[11px] print:text-[7pt]'
							: 'text-sm print:text-[11pt]'}"
					>
						{data.item.code}
					</p>
					<p
						class="mt-0.5 font-semibold leading-tight text-ink {selectedSize === '3x3'
							? 'text-[9px] print:text-[4.5pt]'
							: 'text-[11px] print:text-[7pt]'}"
					>
						Scan jika menemukan barang ini
					</p>
					<p
						class="mt-0.5 font-semibold text-primary {selectedSize === '3x3'
							? 'text-[8.5px] print:text-[4pt]'
							: 'text-[10px] print:text-[6.5pt]'}"
					>
						{data.appDomain}
					</p>
				</div>
			{/each}
		</div>
	</section>

	<!-- Single label quick download -->
	<div class="no-print text-center">
		<a
			href={singleDownloadUrl}
			download={`arvo-label-${data.item.code.toLowerCase()}-${selectedSize}.svg`}
			class="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] px-3 text-xs font-semibold text-primary hover:underline"
		>
			<Icon name="download" size={16} />
			<span>Unduh 1 label tunggal ukuran {selectedSize === '3x3' ? '3x3 cm' : '5x5 cm'}</span>
		</a>
	</div>
</main>

<!-- Sticky bottom download & print bar -->
<div
	class="no-print sticky-bar-shadow fixed right-0 bottom-0 left-0 z-30 border-t border-border bg-surface px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
>
	<div class="mx-auto grid max-w-xl grid-cols-2 gap-2.5">
		<a
			href={sheetDownloadUrl}
			download={`arvo-lembar-a4-${data.item.code.toLowerCase()}-${selectedSize}.svg`}
			class="inline-flex h-[52px] items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
		>
			<Icon name="download" size={16} />
			<span>Unduh A4</span>
		</a>
		<button
			type="button"
			onclick={() => window.print()}
			class="inline-flex h-[52px] items-center justify-center gap-2 whitespace-nowrap rounded-[12px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
		>
			<Icon name="printer" size={16} />
			<span>Cetak A4</span>
		</button>
	</div>
</div>
