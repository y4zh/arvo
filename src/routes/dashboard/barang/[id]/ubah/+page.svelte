<script lang="ts">
	import BrandHeader from '$lib/components/BrandHeader.svelte';
	import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
	import ItemForm from '$lib/components/ItemForm.svelte';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	let { data, form }: Props = $props();

	let confirmOpen = $state(false);
	let deleting = $state(false);
	let deleteFormEl: HTMLFormElement | undefined = $state();
</script>

<svelte:head>
	<title>Ubah {data.item.name} | {data.appName}</title>
</svelte:head>

<BrandHeader
	backHref={`/dashboard/barang/${encodeURIComponent(data.item.id)}`}
	backLabel="Kembali ke detail barang"
	title="Ubah barang"
	subtitle={data.item.code}
/>

<main class="mx-auto w-full max-w-xl space-y-4 px-5 py-6">
	<ItemForm
		mode="edit"
		initial={{
			name: data.item.name,
			category: data.item.category,
			description: data.item.description,
			photoUrl: data.item.photoUrl,
			status: data.item.status,
			lastLocation: data.item.lastLocation,
			chronology: data.item.chronology,
			showWhatsapp: data.item.showWhatsapp,
			showInstagram: data.item.showInstagram
		}}
		ownerContacts={{
			whatsappNumber: data.owner.whatsappNumber,
			instagramHandle: data.owner.instagramHandle
		}}
		formState={form}
		onRequestDelete={() => {
			confirmOpen = true;
		}}
	/>

	<form method="POST" action="?/delete" bind:this={deleteFormEl} class="hidden"></form>
</main>

<ConfirmDialog
	bind:open={confirmOpen}
	title={`Hapus "${data.item.name}"?`}
	description={`Penghapusan bersifat permanen dan menghapus laporan terkait. Kode ${data.item.code} tidak akan dipakai ulang agar stiker lama tidak tertukar.`}
	confirmLabel="Ya, hapus permanen"
	cancelLabel="Batal"
	danger={true}
	busy={deleting}
	onCancel={() => {
		confirmOpen = false;
	}}
	onConfirm={() => {
		deleting = true;
		deleteFormEl?.submit();
	}}
/>
