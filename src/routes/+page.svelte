<script lang="ts">
	import BrandHeader from '$lib/components/BrandHeader.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import StatusChip from '$lib/components/StatusChip.svelte';
	import { formatIndonesianTime } from '$lib/utils/format';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	let { data, form }: Props = $props();
</script>

<svelte:head>
	<title>{data.appName} | Temukan & Kembalikan Barang Berstiker QR</title>
	<meta
		name="description"
		content="Scan stiker QR atau masukkan kode barang untuk melihat informasi barang dan membantu mengembalikannya ke pemilik."
	/>
</svelte:head>

<div class="flex min-h-dvh flex-col bg-background">
	<BrandHeader>
		{#snippet right()}
			{#if data.isLoggedIn}
				<a
					href="/dashboard"
					class="inline-flex min-h-[44px] items-center rounded-[12px] border border-border bg-surface px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
				>
					Dasbor
				</a>
			{:else}
				<a
					href="/login"
					class="inline-flex min-h-[44px] items-center rounded-[12px] px-3 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft"
				>
					Masuk pemilik
				</a>
			{/if}
		{/snippet}
	</BrandHeader>

	<main class="mx-auto w-full max-w-xl flex-1 px-5 py-6">
		<!-- Hero & manual code lookup -->
		<section class="rounded-[16px] border border-border bg-surface p-5 sm:p-6">
			<h1 class="text-[28px] font-bold leading-[1.18] tracking-[-0.02em] text-ink sm:text-[32px]">
				Nemu barang berstiker QR?
			</h1>
			<p class="mt-2.5 text-sm leading-relaxed text-ink-secondary sm:text-base">
				Scan QR atau masukkan kode di stiker untuk melihat status barang dan menghubungi pemiliknya.
			</p>

			<search class="mt-5 block">
				<form method="POST" action="?/lookup" class="space-y-3.5">
					<div>
						<label for="code-input" class="block text-[13px] font-semibold tracking-wide text-ink">
							Kode barang
						</label>
						<input
							id="code-input"
							name="code"
							type="text"
							required
							maxlength="24"
							autocorrect="off"
							autocapitalize="characters"
							spellcheck="false"
							autocomplete="off"
							enterkeyhint="search"
							placeholder="ARV-7K2M"
							defaultValue={form?.codeInput ?? ''}
							aria-invalid={form?.error ? 'true' : undefined}
							aria-describedby={form?.error ? 'code-input-err' : 'code-input-help'}
							class="item-code mt-1.5 h-[52px] w-full rounded-[12px] border border-border bg-surface px-4 text-base font-bold text-ink placeholder:font-semibold placeholder:text-ink-secondary/50 focus:border-primary"
						/>
						{#if form?.error}
							<p id="code-input-err" role="alert" class="mt-1.5 text-xs font-medium text-danger">
								{form.error}
							</p>
						{:else}
							<p id="code-input-help" class="mt-1.5 text-xs text-ink-secondary">
								Kode ada di bawah QR pada stiker. Tanda hubung dan huruf besar boleh diabaikan.
							</p>
						{/if}
					</div>

					<button
						type="submit"
						class="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
					>
						<Icon name="search" size={16} />
						<span>Cari barang</span>
					</button>
				</form>
			</search>
		</section>

		<!-- Public list of LOST items ONLY -->
		<section aria-labelledby="lost-list-heading" class="mt-7">
			<div class="flex items-center justify-between gap-2">
				<h2 id="lost-list-heading" class="text-lg font-bold text-ink">
					Barang yang dilaporkan hilang
				</h2>
				<span
					class="tabular-nums inline-flex items-center rounded-[8px] bg-lost-soft px-2.5 py-1 text-xs font-bold text-lost-strong"
				>
					{data.lostItems.length}
				</span>
			</div>

			{#if data.lostItems.length === 0}
				<div class="mt-3 rounded-[16px] border border-border bg-surface p-6 text-center">
					<div
						class="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-safe-soft text-safe"
					>
						<Icon name="shield-check" size={24} />
					</div>
					<p class="mt-3 text-base font-bold text-ink">Tidak ada barang yang dilaporkan hilang</p>
					<p class="mt-1 text-sm text-ink-secondary">
						Jika Anda menemukan barang berstiker {data.appName}, masukkan kodenya di atas untuk
						menitipkan info ke pemilik.
					</p>
				</div>
			{:else}
				<ul class="mt-3 space-y-3">
					{#each data.lostItems as item (item.code)}
						<li>
							<a
								href={`/b/${encodeURIComponent(item.code)}`}
								class="flex items-start gap-3.5 rounded-[16px] border border-border bg-surface p-3.5 transition-colors hover:border-primary/50"
							>
								<div
									class="h-20 w-20 shrink-0 overflow-hidden rounded-[12px] border border-border bg-surface-muted"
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
											<Icon name="package" size={24} />
										</div>
									{/if}
								</div>

								<div class="min-w-0 flex-1">
									<div class="flex items-start justify-between gap-2">
										<p class="text-base font-bold leading-snug text-ink">{item.name}</p>
										<div class="shrink-0">
											<StatusChip status="hilang" size="sm" />
										</div>
									</div>

									<p class="item-code mt-0.5 text-xs font-bold text-ink-secondary">
										{item.code}
									</p>

									{#if item.lastLocation}
										<p class="mt-2 flex items-center gap-1.5 text-xs text-ink-secondary">
											<Icon name="map-pin" size={16} class="shrink-0 text-lost" />
											<span class="truncate">{item.lastLocation}</span>
										</p>
									{/if}

									<p class="mt-1 flex items-center gap-1.5 text-xs text-ink-secondary">
										<Icon name="clock" size={16} class="shrink-0" />
										<span>Dilaporkan {formatIndonesianTime(item.updatedAt)}</span>
									</p>
								</div>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</main>

	<footer class="border-t border-border bg-surface py-5">
		<div class="mx-auto max-w-xl px-5 text-center text-xs leading-relaxed text-ink-secondary">
			<p>Penemu tidak perlu login atau pasang aplikasi untuk membantu mengembalikan barang.</p>
			<p class="mt-1 font-semibold text-ink">{data.appDomain}</p>
		</div>
	</footer>
</div>
