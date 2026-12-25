<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from './Icon.svelte';

	interface Props {
		heading?: string;
		helperText?: string;
		formState?: {
			success?: boolean;
			message?: string;
			error?: string;
			fieldErrors?: Record<string, string>;
			values?: {
				finderName?: string;
				locationFound?: string;
				message?: string;
			};
		} | null;
	}

	let {
		heading = 'Titip info ke pemilik',
		helperText = 'Tulis lokasi penemuan dan pesan singkat. Info ini langsung masuk ke dasbor pemilik.',
		formState = null
	}: Props = $props();

	let submitting = $state(false);
</script>

<section
	aria-labelledby="finder-report-heading"
	class="rounded-[16px] border border-border bg-surface p-5"
>
	<h2 id="finder-report-heading" class="text-lg font-bold text-ink">{heading}</h2>
	<p class="mt-1 text-sm leading-relaxed text-ink-secondary">{helperText}</p>

	{#if formState?.success}
		<div
			role="status"
			aria-live="polite"
			class="mt-4 flex items-start gap-3 rounded-[12px] border border-safe/20 bg-safe-soft p-4 text-sm text-safe"
		>
			<Icon name="check" size={20} class="mt-0.5 shrink-0" />
			<div>
				<p class="font-semibold">Info berhasil dikirim</p>
				<p class="mt-0.5 text-ink">
					{formState.message || 'Terima kasih sudah membantu. Pemilik dapat langsung membaca info dari Anda.'}
				</p>
			</div>
		</div>
	{:else}
		{#if formState?.error}
			<div
				role="alert"
				aria-live="assertive"
				class="mt-4 rounded-[12px] border border-danger/25 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
			>
				{formState.error}
			</div>
		{/if}

		<form
			method="POST"
			action="?/report"
			aria-labelledby="finder-report-heading"
			class="mt-4 space-y-4"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					await update();
					submitting = false;
				};
			}}
		>
			<!-- Honeypot anti-spam field hidden from users and assistive tech -->
			<div class="sr-only-field" aria-hidden="true">
				<label for="report-website">Website</label>
				<input
					id="report-website"
					name="website"
					type="text"
					tabindex="-1"
					autocomplete="off"
					value=""
				/>
			</div>

			<div>
				<label for="finder-name" class="block text-[13px] font-semibold tracking-wide text-ink">
					Nama Anda <span class="font-normal text-ink-secondary">(opsional)</span>
				</label>
				<input
					id="finder-name"
					name="finderName"
					type="text"
					maxlength="80"
					autocomplete="name"
					enterkeyhint="next"
					placeholder="Contoh: Raka"
					defaultValue={formState?.values?.finderName ?? ''}
					aria-invalid={formState?.fieldErrors?.finderName ? 'true' : undefined}
					aria-describedby={formState?.fieldErrors?.finderName ? 'finder-name-err' : undefined}
					class="mt-1.5 h-[52px] w-full rounded-[12px] border border-border bg-surface px-4 text-base text-ink placeholder:text-ink-secondary/70 focus:border-primary"
				/>
				{#if formState?.fieldErrors?.finderName}
					<p id="finder-name-err" class="mt-1.5 text-xs font-medium text-danger">
						{formState.fieldErrors.finderName}
					</p>
				{/if}
			</div>

			<div>
				<label for="location-found" class="block text-[13px] font-semibold tracking-wide text-ink">
					Lokasi ditemukan <span class="text-danger" aria-hidden="true">*</span>
				</label>
				<input
					id="location-found"
					name="locationFound"
					type="text"
					required
					minlength="2"
					maxlength="200"
					enterkeyhint="next"
					placeholder="Contoh: Meja kasir kafe atau lobi gedung"
					defaultValue={formState?.values?.locationFound ?? ''}
					aria-invalid={formState?.fieldErrors?.locationFound ? 'true' : undefined}
					aria-describedby={formState?.fieldErrors?.locationFound
						? 'location-found-err'
						: undefined}
					class="mt-1.5 h-[52px] w-full rounded-[12px] border border-border bg-surface px-4 text-base text-ink placeholder:text-ink-secondary/70 focus:border-primary"
				/>
				{#if formState?.fieldErrors?.locationFound}
					<p id="location-found-err" class="mt-1.5 text-xs font-medium text-danger">
						{formState.fieldErrors.locationFound}
					</p>
				{/if}
			</div>

			<div>
				<label for="finder-message" class="block text-[13px] font-semibold tracking-wide text-ink">
					Pesan singkat <span class="text-danger" aria-hidden="true">*</span>
				</label>
				<textarea
					id="finder-message"
					name="message"
					required
					minlength="3"
					maxlength="1000"
					rows="3"
					placeholder="Contoh: Barang saya titipkan ke petugas keamanan di pintu masuk."
					aria-invalid={formState?.fieldErrors?.message ? 'true' : undefined}
					aria-describedby={formState?.fieldErrors?.message ? 'finder-message-err' : 'finder-message-help'}
					class="mt-1.5 w-full resize-y rounded-[12px] border border-border bg-surface px-4 py-3 text-base leading-relaxed text-ink placeholder:text-ink-secondary/70 focus:border-primary"
				>{formState?.values?.message ?? ''}</textarea>
				{#if formState?.fieldErrors?.message}
					<p id="finder-message-err" class="mt-1.5 text-xs font-medium text-danger">
						{formState.fieldErrors.message}
					</p>
				{:else}
					<p id="finder-message-help" class="mt-1.5 text-xs text-ink-secondary">
						Boleh sertakan cara mengambil barang atau kontak Anda jika berkenan.
					</p>
				{/if}
			</div>

			<button
				type="submit"
				disabled={submitting}
				class="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
			>
				<Icon name="send" size={16} />
				<span>{submitting ? 'Mengirim info...' : 'Kirim info ke pemilik'}</span>
			</button>
		</form>
	{/if}
</section>
