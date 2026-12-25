<script lang="ts">
	import { page } from '$app/state';
	import Icon from './Icon.svelte';

	interface Props {
		unreadReports?: number;
	}

	let { unreadReports = 0 }: Props = $props();

	let pathname = $derived(page.url.pathname);
	let isItems = $derived(
		pathname === '/dashboard' ||
			(pathname.startsWith('/dashboard/barang/') && pathname !== '/dashboard/barang/baru')
	);
	let isAdd = $derived(pathname === '/dashboard/barang/baru');
	let isReports = $derived(pathname.startsWith('/dashboard/laporan'));
	let isProfile = $derived(pathname.startsWith('/dashboard/profil'));
</script>

<nav
	aria-label="Navigasi dasbor pemilik"
	class="no-print sticky-bar-shadow fixed right-0 bottom-0 left-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
>
	<div class="mx-auto grid max-w-xl grid-cols-4 items-center gap-1 px-3 py-2">
		<a
			href="/dashboard"
			aria-current={isItems ? 'page' : undefined}
			class="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-[12px] px-2 py-1.5 text-xs font-semibold transition-colors {isItems
				? 'text-primary'
				: 'text-ink-secondary hover:text-ink'}"
		>
			<Icon name="package" size={20} />
			<span>Barang</span>
		</a>

		<a
			href="/dashboard/barang/baru"
			aria-current={isAdd ? 'page' : undefined}
			class="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-[12px] px-2 py-1.5 text-xs font-semibold transition-colors {isAdd
				? 'bg-primary-hover text-on-primary'
				: 'bg-primary text-on-primary hover:bg-primary-hover'}"
		>
			<Icon name="plus" size={20} />
			<span>Tambah</span>
		</a>

		<a
			href="/dashboard/laporan"
			aria-current={isReports ? 'page' : undefined}
			class="relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-[12px] px-2 py-1.5 text-xs font-semibold transition-colors {isReports
				? 'text-primary'
				: 'text-ink-secondary hover:text-ink'}"
		>
			<span class="relative inline-flex">
				<Icon name="inbox" size={20} />
				{#if unreadReports > 0}
					<span
						aria-label={`${unreadReports} laporan belum dibaca`}
						class="tabular-nums absolute -top-1.5 -right-2.5 inline-flex min-w-[18px] items-center justify-center rounded-[6px] bg-lost px-1 text-[10px] font-bold leading-4 text-on-primary"
					>
						{unreadReports > 99 ? '99+' : unreadReports}
					</span>
				{/if}
			</span>
			<span>Laporan</span>
		</a>

		<a
			href="/dashboard/profil"
			aria-current={isProfile ? 'page' : undefined}
			class="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-[12px] px-2 py-1.5 text-xs font-semibold transition-colors {isProfile
				? 'text-primary'
				: 'text-ink-secondary hover:text-ink'}"
		>
			<Icon name="user" size={20} />
			<span>Profil</span>
		</a>
	</div>
</nav>
