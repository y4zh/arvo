<script lang="ts">
	export type IconName =
		| 'arrow-left'
		| 'search'
		| 'qr-code'
		| 'shield-check'
		| 'alert-triangle'
		| 'map-pin'
		| 'clock'
		| 'message-circle'
		| 'instagram'
		| 'send'
		| 'package'
		| 'plus'
		| 'inbox'
		| 'user'
		| 'chevron-right'
		| 'camera'
		| 'download'
		| 'printer'
		| 'copy'
		| 'check'
		| 'trash'
		| 'eye'
		| 'eye-off'
		| 'external-link'
		| 'bell'
		| 'mail'
		| 'log-out'
		| 'lock'
		| 'info';

	interface Props {
		name: IconName;
		size?: 16 | 20 | 24;
		class?: string;
	}

	let { name, size = 20, class: className = '' }: Props = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.75"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	class={className}
>
	{#if name === 'arrow-left'}
		<path d="M19 12H5" />
		<path d="m12 19-7-7 7-7" />
	{:else if name === 'search'}
		<circle cx="11" cy="11" r="7" />
		<path d="m20 20-3.5-3.5" />
	{:else if name === 'qr-code'}
		<rect x="3" y="3" width="6" height="6" rx="1" />
		<rect x="15" y="3" width="6" height="6" rx="1" />
		<rect x="3" y="15" width="6" height="6" rx="1" />
		<path d="M15 15h2v2h-2z" />
		<path d="M19 15h2v2" />
		<path d="M15 19v2h2" />
		<path d="M19 19h2v2h-2z" />
	{:else if name === 'shield-check'}
		<path d="M12 3 4 7v5c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V7l-8-4Z" />
		<path d="m9 12 2 2 4-4" />
	{:else if name === 'alert-triangle'}
		<path d="m10.3 3.9-7.2 12.6A2 2 0 0 0 4.8 19.5h14.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
		<path d="M12 9v4" />
		<path d="M12 16.5h.01" />
	{:else if name === 'map-pin'}
		<path d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11Z" />
		<circle cx="12" cy="10" r="2.5" />
	{:else if name === 'clock'}
		<circle cx="12" cy="12" r="9" />
		<path d="M12 7v5l3 2" />
	{:else if name === 'message-circle'}
		<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
	{:else if name === 'instagram'}
		<rect x="3" y="3" width="18" height="18" rx="5" />
		<circle cx="12" cy="12" r="4" />
		<path d="M17.5 6.5h.01" />
	{:else if name === 'send'}
		<path d="m22 2-7 20-4-9-9-4 20-7Z" />
		<path d="M22 2 11 13" />
	{:else if name === 'package'}
		<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
		<path d="M12 12 4 7.5" />
		<path d="m12 12 8-4.5" />
		<path d="M12 12v9" />
	{:else if name === 'plus'}
		<path d="M12 5v14" />
		<path d="M5 12h14" />
	{:else if name === 'inbox'}
		<path d="M4 13V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7" />
		<path d="M4 13h4.5l1.5 2.5h4l1.5-2.5H20v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5Z" />
	{:else if name === 'user'}
		<circle cx="12" cy="8" r="4" />
		<path d="M5 20a7 7 0 0 1 14 0" />
	{:else if name === 'chevron-right'}
		<path d="m9 6 6 6-6 6" />
	{:else if name === 'camera'}
		<path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" />
		<circle cx="12" cy="13" r="3.5" />
	{:else if name === 'download'}
		<path d="M12 3v12" />
		<path d="m7 10 5 5 5-5" />
		<path d="M4 19h16" />
	{:else if name === 'printer'}
		<path d="M6 9V4h12v5" />
		<path d="M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
		<rect x="6" y="14" width="12" height="6" rx="1" />
	{:else if name === 'copy'}
		<rect x="9" y="9" width="11" height="11" rx="2" />
		<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
	{:else if name === 'check'}
		<path d="m5 12 5 5L20 7" />
	{:else if name === 'trash'}
		<path d="M4 6h16" />
		<path d="M9 6V4h6v2" />
		<path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" />
		<path d="M10 11v6" />
		<path d="M14 11v6" />
	{:else if name === 'eye'}
		<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
		<circle cx="12" cy="12" r="3" />
	{:else if name === 'eye-off'}
		<path d="m3 3 18 18" />
		<path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
		<path d="M9.9 5.2A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-3.1 4" />
		<path d="M6.6 6.6A15.6 15.6 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 4.3-1" />
	{:else if name === 'external-link'}
		<path d="M14 4h6v6" />
		<path d="M10 14 20 4" />
		<path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
	{:else if name === 'bell'}
		<path d="M6 8a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8H3.5S6 14 6 8Z" />
		<path d="M10 20a2 2 0 0 0 4 0" />
	{:else if name === 'mail'}
		<rect x="3" y="5" width="18" height="14" rx="2" />
		<path d="m4 7 8 6 8-6" />
	{:else if name === 'log-out'}
		<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
		<path d="m16 17 5-5-5-5" />
		<path d="M21 12H9" />
	{:else if name === 'lock'}
		<rect x="4" y="11" width="16" height="10" rx="2" />
		<path d="M8 11V7a4 4 0 1 1 8 0v4" />
	{:else if name === 'info'}
		<circle cx="12" cy="12" r="9" />
		<path d="M12 16v-4" />
		<path d="M12 8h.01" />
	{/if}
</svg>
