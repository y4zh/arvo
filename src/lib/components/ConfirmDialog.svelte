<script lang="ts">
	interface Props {
		open: boolean;
		title: string;
		description: string;
		confirmLabel?: string;
		cancelLabel?: string;
		danger?: boolean;
		busy?: boolean;
		onConfirm: () => void;
		onCancel: () => void;
	}

	let {
		open = $bindable(false),
		title,
		description,
		confirmLabel = 'Hapus',
		cancelLabel = 'Batal',
		danger = true,
		busy = false,
		onConfirm,
		onCancel
	}: Props = $props();

	let dialogEl: HTMLDialogElement | undefined = $state();

	$effect(() => {
		if (!dialogEl) return;
		if (open && !dialogEl.open) {
			dialogEl.showModal();
		} else if (!open && dialogEl.open) {
			dialogEl.close();
		}
	});

	function handleClose() {
		if (dialogEl) {
			dialogEl.returnValue = '';
		}
		if (open) {
			open = false;
			onCancel();
		}
	}
</script>

<dialog
	bind:this={dialogEl}
	onclose={handleClose}
	aria-labelledby="confirm-dialog-title"
	aria-describedby="confirm-dialog-desc"
	class="m-auto w-[calc(100%-2.5rem)] max-w-md rounded-[16px] border border-border bg-surface p-6 text-ink"
>
	<h1 id="confirm-dialog-title" class="text-lg font-bold leading-snug text-ink">{title}</h1>
	<p id="confirm-dialog-desc" class="mt-2 text-sm leading-relaxed text-ink-secondary">
		{description}
	</p>

	<div class="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
		<!-- svelte-ignore a11y_autofocus -->
		<button
			type="button"
			autofocus
			disabled={busy}
			onclick={() => {
				open = false;
				onCancel();
			}}
			class="inline-flex h-12 min-w-[110px] items-center justify-center rounded-[12px] border border-border bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted disabled:opacity-60"
		>
			{cancelLabel}
		</button>
		<button
			type="button"
			disabled={busy}
			onclick={onConfirm}
			class="inline-flex h-12 min-w-[120px] items-center justify-center rounded-[12px] px-5 text-sm font-semibold text-on-primary transition-colors disabled:opacity-60 {danger
				? 'bg-danger hover:bg-[#931E18]'
				: 'bg-primary hover:bg-primary-hover'}"
		>
			{busy ? 'Memproses...' : confirmLabel}
		</button>
	</div>
</dialog>
