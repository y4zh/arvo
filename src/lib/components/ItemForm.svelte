<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { ITEM_CATEGORIES, type ItemStatus } from '$lib/utils/validation';
	import Icon from './Icon.svelte';

	interface Props {
		mode: 'create' | 'edit';
		initial?: {
			name: string;
			category: string;
			description: string;
			photoUrl: string | null;
			status: ItemStatus;
			lastLocation: string;
			chronology: string;
			showWhatsapp: boolean;
			showInstagram: boolean;
		};
		ownerContacts: {
			whatsappNumber: string;
			instagramHandle: string;
		};
		formState?: {
			error?: string;
			fieldErrors?: Record<string, string>;
		} | null;
		onRequestDelete?: () => void;
	}

	let {
		mode,
		initial = {
			name: '',
			category: 'Dompet',
			description: '',
			photoUrl: null,
			status: 'aman',
			lastLocation: '',
			chronology: '',
			showWhatsapp: true,
			showInstagram: true
		},
		ownerContacts,
		formState = null,
		onRequestDelete
	}: Props = $props();

	const init = untrack(() => initial);
	let name = $state(init.name);
	let category = $state(init.category || ITEM_CATEGORIES[0]);
	let description = $state(init.description);
	let photoUrl = $state<string | null>(init.photoUrl);
	let status = $state<ItemStatus>(init.status);
	let lastLocation = $state(init.lastLocation);
	let chronology = $state(init.chronology);
	let showWhatsapp = $state(init.showWhatsapp);
	let showInstagram = $state(init.showInstagram);

	let uploadingPhoto = $state(false);
	let uploadError = $state('');
	let submitting = $state(false);

	async function handlePhotoSelected(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		uploadError = '';
		if (file.size > 5 * 1024 * 1024) {
			uploadError = 'Ukuran foto maksimal 5 MB.';
			input.value = '';
			return;
		}

		uploadingPhoto = true;
		try {
			const body = new FormData();
			body.append('photo', file);
			const res = await fetch('/api/owner/upload', {
				method: 'POST',
				body
			});
			let payload: { url?: string; error?: string } = {};
			try {
				payload = await res.json();
			} catch {
				payload = {};
			}
			if (!res.ok) {
				uploadError =
					payload.error ||
					'Foto belum bisa disimpan saat ini. Coba lagi nanti atau simpan tanpa foto.';
			} else if (typeof payload.url === 'string') {
				photoUrl = payload.url;
			}
		} catch {
			uploadError = 'Gagal terhubung ke server saat mengunggah foto. Coba lagi atau simpan tanpa foto.';
		} finally {
			uploadingPhoto = false;
			input.value = '';
		}
	}
</script>

{#if formState?.error}
	<div
		role="alert"
		aria-live="assertive"
		class="rounded-[12px] border border-danger/25 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
	>
		{formState.error}
	</div>
{/if}

<form
	method="POST"
	action={mode === 'edit' ? '?/update' : undefined}
	enctype="multipart/form-data"
	class="space-y-5"
	use:enhance={() => {
		submitting = true;
		return async ({ update }) => {
			await update();
			submitting = false;
		};
	}}
>
	<input type="hidden" name="photoUrl" value={photoUrl ?? ''} />

	<!-- Photo preview with overlay change button -->
	<div class="space-y-2">
		<div
			class="relative aspect-[4/3] w-full overflow-hidden rounded-[16px] border border-border bg-surface"
		>
			{#if photoUrl}
				<img src={photoUrl} alt={name || 'Pratinjau foto barang'} class="h-full w-full object-cover" />
			{:else}
				<div class="flex h-full w-full flex-col items-center justify-center gap-2 text-ink-secondary">
					<Icon name="camera" size={24} />
					<p class="text-sm font-medium">Tambahkan foto barang</p>
				</div>
			{/if}

			<label
				for="item-photo-input"
				class="absolute right-3 bottom-3 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-border bg-surface/95 px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
			>
				<Icon name="camera" size={16} />
				<span>{uploadingPhoto ? 'Mengunggah...' : photoUrl ? 'Ganti foto' : 'Pilih foto'}</span>
			</label>
			<input
				id="item-photo-input"
				name="photoFile"
				type="file"
				accept="image/jpeg,image/png,image/webp"
				onchange={handlePhotoSelected}
				class="sr-only"
			/>
		</div>

		{#if uploadError}
			<p role="alert" class="text-xs font-medium text-danger">{uploadError}</p>
		{:else}
			<p class="text-xs text-ink-secondary">
				Gunakan foto jelas dengan latar polos. Format JPG, PNG, atau WebP maksimal 5 MB.
			</p>
		{/if}
	</div>

	<!-- Basic item details -->
	<div class="space-y-4 rounded-[16px] border border-border bg-surface p-5">
		<div>
			<label for="item-name" class="block text-[13px] font-semibold tracking-wide text-ink">
				Nama barang <span class="text-danger" aria-hidden="true">*</span>
			</label>
			<input
				id="item-name"
				name="name"
				type="text"
				required
				minlength="2"
				maxlength="80"
				bind:value={name}
				placeholder="Contoh: Dompet kulit cokelat"
				aria-invalid={formState?.fieldErrors?.name ? 'true' : undefined}
				class="mt-1.5 h-[52px] w-full rounded-[12px] border border-border bg-surface px-4 text-base text-ink placeholder:text-ink-secondary/60 focus:border-primary"
			/>
			{#if formState?.fieldErrors?.name}
				<p class="mt-1.5 text-xs font-medium text-danger">{formState.fieldErrors.name}</p>
			{/if}
		</div>

		<div>
			<label for="item-category" class="block text-[13px] font-semibold tracking-wide text-ink">
				Kategori <span class="text-danger" aria-hidden="true">*</span>
			</label>
			<select
				id="item-category"
				name="category"
				bind:value={category}
				class="mt-1.5 h-[52px] w-full rounded-[12px] border border-border bg-surface px-4 text-base text-ink focus:border-primary"
			>
				{#each ITEM_CATEGORIES as option}
					<option value={option}>{option}</option>
				{/each}
			</select>
		</div>

		<div>
			<label for="item-description" class="block text-[13px] font-semibold tracking-wide text-ink">
				Deskripsi singkat <span class="font-normal text-ink-secondary">(opsional)</span>
			</label>
			<textarea
				id="item-description"
				name="description"
				rows="3"
				maxlength="400"
				bind:value={description}
				placeholder="Ciri khas barang agar penemu mudah mencocokkan."
				class="mt-1.5 w-full resize-y rounded-[12px] border border-border bg-surface px-4 py-3 text-base leading-relaxed text-ink placeholder:text-ink-secondary/60 focus:border-primary"
			></textarea>
		</div>
	</div>

	<!-- Status selector segmented control + privacy consequence note -->
	<fieldset class="space-y-4 rounded-[16px] border border-border bg-surface p-5">
		<legend class="text-sm font-bold text-ink">Status barang</legend>

		<div class="grid grid-cols-2 gap-1.5 rounded-[12px] border border-border bg-surface-muted p-1">
			<label
				class="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3 text-sm font-semibold transition-colors {status ===
				'aman'
					? 'bg-surface text-safe ring-1 ring-safe/30'
					: 'text-ink-secondary hover:text-ink'}"
			>
				<input type="radio" name="status" value="aman" bind:group={status} class="sr-only" />
				<Icon name="shield-check" size={16} />
				<span>Aman</span>
			</label>

			<label
				class="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3 text-sm font-semibold transition-colors {status ===
				'hilang'
					? 'bg-lost text-on-primary'
					: 'text-ink-secondary hover:text-ink'}"
			>
				<input type="radio" name="status" value="hilang" bind:group={status} class="sr-only" />
				<Icon name="alert-triangle" size={16} />
				<span>Hilang</span>
			</label>
		</div>

		{#if status === 'aman'}
			<p class="text-xs leading-relaxed text-ink-secondary">
				Saat status <strong class="text-safe">Aman</strong>, nomor WhatsApp dan Instagram Anda tidak
				pernah dikirim ke halaman penemu. Penemu hanya bisa menitipkan info lewat formulir.
			</p>
		{:else}
			<p class="text-xs leading-relaxed text-lost-strong">
				Saat status <strong>Hilang</strong>, barang muncul di beranda publik bersama banner hilang,
				lokasi terakhir, kronologi, dan tombol kontak yang Anda aktifkan di bawah.
			</p>

			<div class="space-y-4 border-t border-border pt-4">
				<div>
					<label
						for="item-last-location"
						class="block text-[13px] font-semibold tracking-wide text-ink"
					>
						Lokasi terakhir terlihat <span class="text-danger" aria-hidden="true">*</span>
					</label>
					<input
						id="item-last-location"
						name="lastLocation"
						type="text"
						required={status === 'hilang'}
						maxlength="200"
						bind:value={lastLocation}
						placeholder="Contoh: Kafe Kopi Kenangan, Jl. Sudirman"
						aria-invalid={formState?.fieldErrors?.lastLocation ? 'true' : undefined}
						class="mt-1.5 h-[52px] w-full rounded-[12px] border border-border bg-surface px-4 text-base text-ink placeholder:text-ink-secondary/60 focus:border-primary"
					/>
					{#if formState?.fieldErrors?.lastLocation}
						<p class="mt-1.5 text-xs font-medium text-danger">
							{formState.fieldErrors.lastLocation}
						</p>
					{/if}
				</div>

				<div>
					<label
						for="item-chronology"
						class="block text-[13px] font-semibold tracking-wide text-ink"
					>
						Kronologi singkat <span class="font-normal text-ink-secondary">(opsional)</span>
					</label>
					<textarea
						id="item-chronology"
						name="chronology"
						rows="3"
						maxlength="600"
						bind:value={chronology}
						placeholder="Ceritakan singkat waktu dan perkiraan tempat terakhir barang dipakai."
						class="mt-1.5 w-full resize-y rounded-[12px] border border-border bg-surface px-4 py-3 text-base leading-relaxed text-ink placeholder:text-ink-secondary/60 focus:border-primary"
					></textarea>
				</div>
			</div>
		{/if}
	</fieldset>

	<!-- Per-item contact visibility switches when Hilang -->
	<fieldset class="space-y-3 rounded-[16px] border border-border bg-surface p-5">
		<legend class="text-sm font-bold text-ink">Kontak yang tampil saat Hilang</legend>
		<p class="text-xs leading-relaxed text-ink-secondary">
			Nomor WhatsApp dan handle Instagram diambil dari halaman
			<a href="/dashboard/profil" class="font-semibold text-primary hover:underline">Profil</a>.
		</p>

		<label
			class="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-border px-4 py-3"
		>
			<div class="min-w-0">
				<span class="block text-sm font-semibold text-ink">Tampilkan Chat WhatsApp</span>
				<span class="block truncate text-xs text-ink-secondary">
					{ownerContacts.whatsappNumber
						? `Nomor tersimpan: +${ownerContacts.whatsappNumber}`
						: 'Nomor belum diisi di Profil'}
				</span>
			</div>
			<input
				type="checkbox"
				name="showWhatsapp"
				bind:checked={showWhatsapp}
				class="h-5 w-5 shrink-0 accent-primary"
			/>
		</label>

		<label
			class="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-border px-4 py-3"
		>
			<div class="min-w-0">
				<span class="block text-sm font-semibold text-ink">Tampilkan Instagram</span>
				<span class="block truncate text-xs text-ink-secondary">
					{ownerContacts.instagramHandle
						? `Akun tersimpan: @${ownerContacts.instagramHandle}`
						: 'Handle belum diisi di Profil'}
				</span>
			</div>
			<input
				type="checkbox"
				name="showInstagram"
				bind:checked={showInstagram}
				class="h-5 w-5 shrink-0 accent-primary"
			/>
		</label>
	</fieldset>

	<button
		type="submit"
		disabled={submitting || uploadingPhoto}
		class="inline-flex h-[52px] w-full items-center justify-center rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
	>
		{submitting ? 'Menyimpan...' : mode === 'create' ? 'Simpan & buat kode QR' : 'Simpan perubahan'}
	</button>

	{#if mode === 'edit' && onRequestDelete}
		<div class="pt-2 text-center">
			<button
				type="button"
				onclick={onRequestDelete}
				class="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] px-4 text-sm font-semibold text-danger transition-colors hover:bg-danger-soft"
			>
				<Icon name="trash" size={16} />
				<span>Hapus barang ini</span>
			</button>
		</div>
	{/if}
</form>
