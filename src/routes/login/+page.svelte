<script lang="ts">
	import { enhance } from '$app/forms';
	import BrandHeader from '$lib/components/BrandHeader.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	let { data, form }: Props = $props();

	let showPassword = $state(false);
	let submitting = $state(false);
	let forgotDialog: HTMLDialogElement | undefined = $state();
</script>

<svelte:head>
	<title>Masuk pemilik | {data.appName}</title>
</svelte:head>

<div class="flex min-h-dvh flex-col bg-background">
	<BrandHeader backHref="/" backLabel="Kembali ke beranda" />

	<main class="mx-auto w-full max-w-xl flex-1 space-y-5 px-5 py-7">
		<section class="rounded-[16px] border border-border bg-surface p-5 sm:p-6">
			<h1 class="text-2xl font-bold tracking-[-0.01em] text-ink">Masuk pemilik</h1>
			<p class="mt-2 text-sm leading-relaxed text-ink-secondary">
				Kelola daftar barang, atur status Aman atau Hilang, cetak label stiker QR, dan baca laporan
				penemu.
			</p>

			{#if form?.error}
				<div
					role="alert"
					aria-live="assertive"
					class="mt-4 rounded-[12px] border border-danger/25 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
				>
					{form.error}
				</div>
			{/if}

			<form
				method="POST"
				class="mt-5 space-y-4"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						await update();
						submitting = false;
					};
				}}
			>
				<div>
					<label for="login-email" class="block text-[13px] font-semibold tracking-wide text-ink">
						Email
					</label>
					<input
						id="login-email"
						name="email"
						type="email"
						required
						autocomplete="username"
						spellcheck="false"
						enterkeyhint="next"
						placeholder="nama@contoh.com"
						defaultValue={form?.email ?? ''}
						aria-invalid={form?.fieldErrors?.email ? 'true' : undefined}
						class="mt-1.5 h-[52px] w-full rounded-[12px] border border-border bg-surface px-4 text-base text-ink placeholder:text-ink-secondary/60 focus:border-primary"
					/>
				</div>

				<div>
					<div class="flex items-center justify-between gap-2">
						<label
							for="login-password"
							class="block text-[13px] font-semibold tracking-wide text-ink"
						>
							Kata sandi
						</label>
						<button
							type="button"
							onclick={() => forgotDialog?.showModal()}
							class="min-h-[36px] rounded-[8px] px-1 text-xs font-semibold text-primary hover:underline"
						>
							Lupa sandi?
						</button>
					</div>

					<div class="relative mt-1.5">
						<input
							id="login-password"
							name="password"
							type={showPassword ? 'text' : 'password'}
							required
							autocomplete="current-password"
							enterkeyhint="done"
							placeholder="Masukkan kata sandi"
							aria-invalid={form?.fieldErrors?.password ? 'true' : undefined}
							class="h-[52px] w-full rounded-[12px] border border-border bg-surface pr-12 pl-4 text-base text-ink placeholder:text-ink-secondary/60 focus:border-primary"
						/>
						<button
							type="button"
							aria-pressed={showPassword}
							aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
							onclick={() => (showPassword = !showPassword)}
							class="absolute top-1 right-1 inline-flex h-[44px] w-[44px] items-center justify-center rounded-[10px] text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink"
						>
							<Icon name={showPassword ? 'eye-off' : 'eye'} size={20} />
						</button>
					</div>
				</div>

				<button
					type="submit"
					disabled={submitting}
					class="inline-flex h-[52px] w-full items-center justify-center rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
				>
					{submitting ? 'Memeriksa...' : 'Masuk dasbor'}
				</button>
			</form>
		</section>

		<section class="flex items-start gap-3 rounded-[16px] border border-border bg-surface p-4">
			<Icon name="info" size={20} class="mt-0.5 shrink-0 text-primary" />
			<div class="text-sm leading-relaxed text-ink-secondary">
				<p class="font-semibold text-ink">Menemukan barang orang lain?</p>
				<p class="mt-0.5">
					Penemu tidak perlu akun. Cukup scan QR atau masukkan kode barang langsung dari
					<a href="/" class="font-semibold text-primary hover:underline">halaman utama</a>.
				</p>
			</div>
		</section>
	</main>
</div>

<dialog
	bind:this={forgotDialog}
	aria-labelledby="forgot-title"
	class="m-auto w-[calc(100%-2.5rem)] max-w-md rounded-[16px] border border-border bg-surface p-6 text-ink"
>
	<h1 id="forgot-title" class="text-lg font-bold text-ink">Atur ulang kata sandi</h1>
	<p class="mt-2 text-sm leading-relaxed text-ink-secondary">
		Pendaftaran publik dan reset sandi mandiri belum dibuka pada versi pribadi ini. Untuk mengatur
		ulang kata sandi pemilik, perbarui akun melalui skrip seed atau konsol database proyek.
	</p>
	<form method="dialog" class="mt-5 flex justify-end">
		<!-- svelte-ignore a11y_autofocus -->
		<button
			type="submit"
			autofocus
			class="inline-flex h-11 items-center justify-center rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
		>
			Mengerti
		</button>
	</form>
</dialog>
