<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import BrandHeader from '$lib/components/BrandHeader.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { formatIndonesianDateTime } from '$lib/utils/format';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	let { data, form }: Props = $props();

	let saving = $state(false);
	let pushBusy = $state(false);
	let pushFeedback = $state('');
	let pushError = $state('');

	function urlBase64ToUint8Array(base64String: string): Uint8Array {
		const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
		const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
		const rawData = atob(base64);
		const outputArray = new Uint8Array(rawData.length);
		for (let i = 0; i < rawData.length; ++i) {
			outputArray[i] = rawData.charCodeAt(i);
		}
		return outputArray;
	}

	async function enablePushOnThisDevice() {
		pushFeedback = '';
		pushError = '';

		if (!data.pushConfigured || !data.vapidPublicKey) {
			pushError = 'Web Push belum aktif di server karena kunci VAPID belum diatur.';
			return;
		}
		if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
			pushError = 'Browser perangkat ini belum mendukung Web Push.';
			return;
		}

		pushBusy = true;
		try {
			const permission = await Notification.requestPermission();
			if (permission !== 'granted') {
				pushError = 'Izin notifikasi belum diberikan pada browser ini.';
				return;
			}

			const reg = await navigator.serviceWorker.ready;
			const applicationServerKey = urlBase64ToUint8Array(data.vapidPublicKey);
			const sub = await reg.pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: new Uint8Array(applicationServerKey)
			});

			const jsonSub = sub.toJSON();
			const res = await fetch('/api/owner/push', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					endpoint: jsonSub.endpoint,
					keys: {
						p256dh: jsonSub.keys?.p256dh || '',
						auth: jsonSub.keys?.auth || ''
					}
				})
			});

			const payload = await res.json();
			if (!res.ok) {
				pushError = payload.error || 'Gagal menyimpan langganan push.';
			} else {
				pushFeedback = 'Notifikasi push berhasil diaktifkan pada perangkat ini.';
				await invalidateAll();
			}
		} catch {
			pushError = 'Gagal mendaftarkan notifikasi push di browser ini.';
		} finally {
			pushBusy = false;
		}
	}

	async function removeSubscription(id: string) {
		pushFeedback = '';
		pushError = '';
		pushBusy = true;
		try {
			const res = await fetch('/api/owner/push', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id })
			});
			if (res.ok) {
				pushFeedback = 'Perangkat berhasil dihapus dari daftar notifikasi push.';
				await invalidateAll();
			} else {
				pushError = 'Gagal menghapus perangkat.';
			}
		} catch {
			pushError = 'Gagal menghubungi server.';
		} finally {
			pushBusy = false;
		}
	}
</script>

<svelte:head>
	<title>Profil & kontak | {data.appName}</title>
</svelte:head>

<BrandHeader>
	{#snippet right()}
		<span class="text-xs font-semibold text-ink-secondary">Profil</span>
	{/snippet}
</BrandHeader>

<main class="mx-auto w-full max-w-xl space-y-5 px-5 py-6">
	<div>
		<h1 class="text-2xl font-bold tracking-[-0.01em] text-ink">Profil & kontak</h1>
		<p class="mt-1 text-sm text-ink-secondary">
			Kontak disimpan sekali di sini dan hanya tampil di halaman publik saat barang berstatus Hilang.
		</p>
	</div>

	{#if form?.saved}
		<div
			role="status"
			aria-live="polite"
			class="flex items-center gap-2.5 rounded-[12px] border border-safe/25 bg-safe-soft px-4 py-3 text-sm font-semibold text-safe"
		>
			<Icon name="check" size={16} />
			<span>{form.message}</span>
		</div>
	{:else if form?.error}
		<div
			role="alert"
			class="rounded-[12px] border border-danger/25 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
		>
			{form.error}
		</div>
	{/if}

	<!-- Profile & notification preferences form -->
	<form
		method="POST"
		action="?/save"
		class="space-y-4 rounded-[16px] border border-border bg-surface p-5"
		use:enhance={() => {
			saving = true;
			return async ({ update }) => {
				await update({ reset: false });
				saving = false;
			};
		}}
	>
		<div>
			<label for="profile-email" class="block text-[13px] font-semibold tracking-wide text-ink">
				Email akun
			</label>
			<input
				id="profile-email"
				type="email"
				value={data.profile.email}
				disabled
				class="mt-1.5 h-[52px] w-full rounded-[12px] border border-border bg-surface-muted px-4 text-base text-ink-secondary"
			/>
		</div>

		<div>
			<label for="profile-name" class="block text-[13px] font-semibold tracking-wide text-ink">
				Nama depan <span class="text-danger" aria-hidden="true">*</span>
			</label>
			<input
				id="profile-name"
				name="displayName"
				type="text"
				required
				minlength="2"
				maxlength="60"
				autocomplete="given-name"
				defaultValue={data.profile.displayName}
				aria-invalid={form?.fieldErrors?.displayName ? 'true' : undefined}
				class="mt-1.5 h-[52px] w-full rounded-[12px] border border-border bg-surface px-4 text-base text-ink focus:border-primary"
			/>
			{#if form?.fieldErrors?.displayName}
				<p class="mt-1.5 text-xs font-medium text-danger">{form.fieldErrors.displayName}</p>
			{:else}
				<p class="mt-1.5 text-xs text-ink-secondary">
					Tampil di halaman penemu sebagai "Milik {data.profile.displayName || 'Anda'}".
				</p>
			{/if}
		</div>

		<div>
			<label for="profile-wa" class="block text-[13px] font-semibold tracking-wide text-ink">
				Nomor WhatsApp
			</label>
			<input
				id="profile-wa"
				name="whatsappNumber"
				type="tel"
				inputmode="tel"
				autocomplete="tel"
				placeholder="Contoh: 081234567890 atau 6281234567890"
				defaultValue={data.profile.whatsappNumber}
				aria-invalid={form?.fieldErrors?.whatsappNumber ? 'true' : undefined}
				class="mt-1.5 h-[52px] w-full rounded-[12px] border border-border bg-surface px-4 text-base text-ink placeholder:text-ink-secondary/60 focus:border-primary"
			/>
			{#if form?.fieldErrors?.whatsappNumber}
				<p class="mt-1.5 text-xs font-medium text-danger">{form.fieldErrors.whatsappNumber}</p>
			{:else}
				<p class="mt-1.5 text-xs text-ink-secondary">
					Dipakai untuk tombol Chat WhatsApp lewat wa.me hanya saat barang Hilang.
				</p>
			{/if}
		</div>

		<div>
			<label for="profile-ig" class="block text-[13px] font-semibold tracking-wide text-ink">
				Handle Instagram
			</label>
			<input
				id="profile-ig"
				name="instagramHandle"
				type="text"
				autocorrect="off"
				autocapitalize="none"
				spellcheck="false"
				placeholder="Contoh: ilyas.dev"
				defaultValue={data.profile.instagramHandle}
				aria-invalid={form?.fieldErrors?.instagramHandle ? 'true' : undefined}
				class="mt-1.5 h-[52px] w-full rounded-[12px] border border-border bg-surface px-4 text-base text-ink placeholder:text-ink-secondary/60 focus:border-primary"
			/>
			{#if form?.fieldErrors?.instagramHandle}
				<p class="mt-1.5 text-xs font-medium text-danger">{form.fieldErrors.instagramHandle}</p>
			{:else}
				<p class="mt-1.5 text-xs text-ink-secondary">Tulis tanpa tanda @.</p>
			{/if}
		</div>

		<fieldset class="space-y-2.5 border-t border-border pt-4">
			<legend class="text-sm font-bold text-ink">Pengaturan notifikasi laporan</legend>

			<label
				class="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-border px-4 py-3"
			>
				<div class="min-w-0">
					<span class="block text-sm font-semibold text-ink">Notifikasi Web Push</span>
					<span class="block text-xs text-ink-secondary">
						Kirim notifikasi ke browser terdaftar saat ada laporan penemu baru.
					</span>
				</div>
				<input
					type="checkbox"
					name="notifyPush"
					checked={data.profile.notifyPush}
					class="h-5 w-5 shrink-0 accent-primary"
				/>
			</label>

			<label
				class="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-border px-4 py-3"
			>
				<div class="min-w-0">
					<span class="block text-sm font-semibold text-ink">Email cadangan</span>
					<span class="block text-xs text-ink-secondary">
						Kirim email ke {data.profile.email} bila push tidak aktif atau gagal terkirim.
					</span>
				</div>
				<input
					type="checkbox"
					name="notifyEmail"
					checked={data.profile.notifyEmail}
					class="h-5 w-5 shrink-0 accent-primary"
				/>
			</label>
		</fieldset>

		<button
			type="submit"
			disabled={saving}
			class="inline-flex h-[52px] w-full items-center justify-center rounded-[12px] bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
		>
			{saving ? 'Menyimpan...' : 'Simpan profil'}
		</button>
	</form>

	<!-- Web Push & Email delivery readiness card -->
	<section class="space-y-4 rounded-[16px] border border-border bg-surface p-5">
		<div class="flex items-center gap-2">
			<Icon name="bell" size={20} class="text-primary" />
			<h2 class="text-base font-bold text-ink">Status saluran notifikasi</h2>
		</div>

		<div class="space-y-2.5 text-sm">
			<div class="flex items-start justify-between gap-3 rounded-[12px] bg-surface-muted p-3.5">
				<div>
					<p class="font-semibold text-ink">Web Push (VAPID)</p>
					<p class="mt-0.5 text-xs text-ink-secondary">
						{#if data.pushConfigured}
							Aktif di server. Perangkat terdaftar: {data.subscriptions.length}.
						{:else}
							Belum aktif di server ini karena VAPID_PUBLIC_KEY dan VAPID_PRIVATE_KEY belum diatur.
						{/if}
					</p>
				</div>
				<span
					class="shrink-0 rounded-[8px] px-2 py-0.5 text-xs font-semibold {data.pushConfigured
						? 'bg-safe-soft text-safe'
						: 'bg-surface text-ink-secondary border border-border'}"
				>
					{data.pushConfigured ? 'Aktif' : 'Nonaktif'}
				</span>
			</div>

			<div class="flex items-start justify-between gap-3 rounded-[12px] bg-surface-muted p-3.5">
				<div>
					<p class="font-semibold text-ink">Email cadangan (Resend)</p>
					<p class="mt-0.5 text-xs text-ink-secondary">
						{#if data.emailConfigured}
							Aktif di server. Siap mengirim email cadangan bila push gagal.
						{:else}
							Belum aktif di server ini karena RESEND_API_KEY belum diatur.
						{/if}
					</p>
				</div>
				<span
					class="shrink-0 rounded-[8px] px-2 py-0.5 text-xs font-semibold {data.emailConfigured
						? 'bg-safe-soft text-safe'
						: 'bg-surface text-ink-secondary border border-border'}"
				>
					{data.emailConfigured ? 'Aktif' : 'Nonaktif'}
				</span>
			</div>
		</div>

		{#if pushFeedback}
			<p role="status" class="text-xs font-semibold text-safe">{pushFeedback}</p>
		{/if}
		{#if pushError}
			<p role="alert" class="text-xs font-medium text-danger">{pushError}</p>
		{/if}

		{#if data.pushConfigured}
			<button
				type="button"
				disabled={pushBusy}
				onclick={enablePushOnThisDevice}
				class="inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-[12px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted disabled:opacity-60"
			>
				<Icon name="bell" size={16} />
				<span>{pushBusy ? 'Memproses...' : 'Aktifkan push di perangkat ini'}</span>
			</button>

			{#if data.subscriptions.length > 0}
				<ul class="space-y-2 border-t border-border pt-3">
					{#each data.subscriptions as sub (sub.id)}
						<li class="flex items-center justify-between gap-2 text-xs">
							<div class="min-w-0">
								<p class="truncate font-semibold text-ink">{sub.userAgent || 'Browser perangkat'}</p>
								<p class="text-ink-secondary">Terdaftar {formatIndonesianDateTime(sub.createdAt)}</p>
							</div>
							<button
								type="button"
								disabled={pushBusy}
								onclick={() => removeSubscription(sub.id)}
								class="inline-flex min-h-[36px] shrink-0 items-center rounded-[8px] px-2.5 font-semibold text-danger hover:bg-danger-soft"
							>
								Hapus
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		{/if}
	</section>

	<!-- Sign out -->
	<form method="POST" action="/logout">
		<button
			type="submit"
			class="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-[12px] border border-border bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
		>
			<Icon name="log-out" size={16} />
			<span>Keluar dari akun</span>
		</button>
	</form>
</main>
