import { z } from 'zod';
import { normalizeInstagramHandle, normalizeWhatsappNumber } from './format';

export const ITEM_CATEGORIES = [
	'Dompet',
	'Kunci',
	'Botol & Tumbler',
	'Tas',
	'Elektronik',
	'Kartu & Dokumen',
	'Lainnya'
] as const;

export const ITEM_STATUSES = ['aman', 'hilang'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const itemInputSchema = z
	.object({
		name: z
			.string()
			.trim()
			.min(2, 'Nama barang minimal 2 karakter.')
			.max(80, 'Nama barang maksimal 80 karakter.'),
		category: z
			.string()
			.trim()
			.min(2, 'Pilih atau isi kategori barang.')
			.max(40, 'Kategori maksimal 40 karakter.'),
		description: z
			.string()
			.trim()
			.max(400, 'Deskripsi maksimal 400 karakter.')
			.optional()
			.default(''),
		photoUrl: z
			.string()
			.trim()
			.max(500, 'Tautan foto terlalu panjang.')
			.optional()
			.nullable(),
		status: z.enum(ITEM_STATUSES, {
			error: 'Status barang harus Aman atau Hilang.'
		}),
		lastLocation: z
			.string()
			.trim()
			.max(200, 'Lokasi terakhir maksimal 200 karakter.')
			.optional()
			.default(''),
		chronology: z
			.string()
			.trim()
			.max(600, 'Kronologi maksimal 600 karakter.')
			.optional()
			.default(''),
		showWhatsapp: z.boolean().default(true),
		showInstagram: z.boolean().default(true)
	})
	.superRefine((data, ctx) => {
		if (data.status === 'hilang' && data.lastLocation.trim().length < 2) {
			ctx.addIssue({
				code: 'custom',
				path: ['lastLocation'],
				message: 'Isi lokasi terakhir terlihat saat barang berstatus Hilang.'
			});
		}
	});

export const statusToggleSchema = z.object({
	status: z.enum(ITEM_STATUSES),
	lastLocation: z.string().trim().max(200).optional(),
	chronology: z.string().trim().max(600).optional()
});

export const finderReportSchema = z.object({
	finderName: z
		.string()
		.trim()
		.max(80, 'Nama penemu maksimal 80 karakter.')
		.optional()
		.default(''),
	locationFound: z
		.string()
		.trim()
		.min(2, 'Tulis lokasi penemuan barang minimal 2 karakter.')
		.max(200, 'Lokasi penemuan maksimal 200 karakter.'),
	message: z
		.string()
		.trim()
		.min(3, 'Tulis pesan singkat minimal 3 karakter.')
		.max(1000, 'Pesan maksimal 1000 karakter.'),
	website: z.string().optional().default('') // Honeypot field
});

export const ownerProfileSchema = z.object({
	displayName: z
		.string()
		.trim()
		.min(2, 'Nama depan minimal 2 karakter.')
		.max(60, 'Nama depan maksimal 60 karakter.'),
	whatsappNumber: z
		.string()
		.trim()
		.max(30, 'Nomor WhatsApp terlalu panjang.')
		.optional()
		.default('')
		.refine(
			(val) => val === '' || normalizeWhatsappNumber(val) !== null,
			'Format nomor WhatsApp tidak valid. Contoh: 081234567890 atau 6281234567890.'
		),
	instagramHandle: z
		.string()
		.trim()
		.max(60, 'Handle Instagram terlalu panjang.')
		.optional()
		.default('')
		.refine(
			(val) => val === '' || normalizeInstagramHandle(val) !== null,
			'Handle Instagram hanya boleh huruf, angka, titik, dan garis bawah.'
		),
	notifyPush: z.boolean().default(true),
	notifyEmail: z.boolean().default(true)
});

export const loginSchema = z.object({
	email: z.string().trim().email('Masukkan alamat email yang valid.'),
	password: z.string().min(1, 'Masukkan kata sandi.')
});

export const pushSubscriptionSchema = z.object({
	endpoint: z.string().url('Endpoint push tidak valid.').max(1000),
	keys: z.object({
		p256dh: z.string().min(10).max(500),
		auth: z.string().min(8).max(500)
	})
});
