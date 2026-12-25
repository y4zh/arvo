import { APP_NAME } from '$lib/config/app';

/**
 * Extracts first name safely for public display ("Milik Ilyas").
 */
export function getFirstName(fullName: string | null | undefined): string {
	const cleaned = (fullName || '').trim();
	if (!cleaned) return 'Pemilik';
	return cleaned.split(/\s+/)[0];
}

/**
 * Normalizes an Indonesian or international WhatsApp phone number to digits-only format for wa.me.
 * Examples: "0812-3456-7890" -> "6281234567890", "+62 812 3456" -> "628123456".
 */
export function normalizeWhatsappNumber(input: string | null | undefined): string | null {
	if (!input) return null;
	let digits = input.replace(/[^\d]/g, '');
	if (!digits) return null;
	if (digits.startsWith('0')) {
		digits = `62${digits.slice(1)}`;
	}
	if (digits.length < 9 || digits.length > 16) return null;
	return digits;
}

/**
 * Builds wa.me deep link with prefilled Bahasa Indonesia message containing item name and code.
 */
export function buildWhatsappUrl(params: {
	phone: string;
	ownerFirstName: string;
	itemName: string;
	itemCode: string;
}): string {
	const normalized = normalizeWhatsappNumber(params.phone);
	if (!normalized) return '';
	const text = `Halo ${params.ownerFirstName}, saya menemukan barang Anda "${params.itemName}" dengan kode ${params.itemCode} lewat ${APP_NAME}.`;
	return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

/**
 * Normalizes an Instagram handle (strips leading @ and whitespace).
 */
export function normalizeInstagramHandle(input: string | null | undefined): string | null {
	if (!input) return null;
	const cleaned = input.trim().replace(/^@+/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '');
	if (!cleaned) return null;
	if (!/^[a-zA-Z0-9._]{1,30}$/.test(cleaned)) return null;
	return cleaned;
}

export function buildInstagramUrl(handle: string): string {
	const clean = normalizeInstagramHandle(handle);
	if (!clean) return '';
	return `https://instagram.com/${encodeURIComponent(clean)}`;
}

/**
 * Formats a Date or ISO timestamp into clean Indonesian relative/short time without em dashes.
 */
export function formatIndonesianTime(input: Date | string | number): string {
	const date = input instanceof Date ? input : new Date(input);
	if (Number.isNaN(date.getTime())) return '';

	const diffMs = Date.now() - date.getTime();
	const diffMin = Math.floor(diffMs / 60000);
	const diffHour = Math.floor(diffMs / 3600000);
	const diffDay = Math.floor(diffMs / 86400000);

	if (diffMin < 1) return 'Baru saja';
	if (diffMin < 60) return `${diffMin} menit lalu`;
	if (diffHour < 24) return `${diffHour} jam lalu`;
	if (diffDay < 7) return `${diffDay} hari lalu`;

	return new Intl.DateTimeFormat('id-ID', {
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	}).format(date);
}

export function formatIndonesianDateTime(input: Date | string | number): string {
	const date = input instanceof Date ? input : new Date(input);
	if (Number.isNaN(date.getTime())) return '';

	return new Intl.DateTimeFormat('id-ID', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	}).format(date);
}
