<script lang="ts">
	import BrandHeader from '$lib/components/BrandHeader.svelte';
	import ItemForm from '$lib/components/ItemForm.svelte';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	let { data, form }: Props = $props();
</script>

<svelte:head>
	<title>Tambah barang | {data.appName}</title>
</svelte:head>

<BrandHeader backHref="/dashboard" backLabel="Kembali ke dasbor" title="Tambah barang" />

<main class="mx-auto w-full max-w-xl space-y-4 px-5 py-6">
	<ItemForm
		mode="create"
		ownerContacts={{
			whatsappNumber: data.owner.whatsappNumber,
			instagramHandle: data.owner.instagramHandle
		}}
		formState={form}
	/>
</main>
