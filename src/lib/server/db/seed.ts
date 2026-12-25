import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { hashPassword } from 'better-auth/crypto';
import { getDb } from './index';
import { account, items, reports, usedCodes, user } from './schema';

const DEV_OWNER_EMAIL = process.env.SEED_OWNER_EMAIL || 'ilyas@arvo.local';
const DEV_OWNER_PASSWORD = process.env.SEED_OWNER_PASSWORD || 'ArvoDev!2026';
const DEV_OWNER_NAME = process.env.SEED_OWNER_NAME || 'Ilyas';
const DEV_OWNER_WHATSAPP = process.env.SEED_OWNER_WHATSAPP || '6281234567890';
const DEV_OWNER_INSTAGRAM = process.env.SEED_OWNER_INSTAGRAM || 'ilyas.dev';

async function seed() {
	const db = getDb(process.env);
	const now = new Date();

	console.log('[arvo] Menjalankan seed data contoh dev...');

	let [owner] = await db.select().from(user).where(eq(user.email, DEV_OWNER_EMAIL)).limit(1);

	if (!owner) {
		const ownerId = 'owner-dev-ilyas';
		const passwordHash = await hashPassword(DEV_OWNER_PASSWORD);

		await db.insert(user).values({
			id: ownerId,
			name: DEV_OWNER_NAME,
			displayName: DEV_OWNER_NAME,
			email: DEV_OWNER_EMAIL,
			emailVerified: true,
			whatsappNumber: DEV_OWNER_WHATSAPP,
			instagramHandle: DEV_OWNER_INSTAGRAM,
			notifyPush: true,
			notifyEmail: true,
			createdAt: now,
			updatedAt: now
		});

		await db.insert(account).values({
			id: `acc-${ownerId}`,
			accountId: ownerId,
			providerId: 'credential',
			userId: ownerId,
			password: passwordHash,
			createdAt: now,
			updatedAt: now
		});

		[owner] = await db.select().from(user).where(eq(user.id, ownerId)).limit(1);
		console.log(`[arvo] Akun pemilik dev dibuat: ${DEV_OWNER_EMAIL}`);
	} else {
		console.log(`[arvo] Akun pemilik dev sudah ada: ${DEV_OWNER_EMAIL}`);
	}

	const seedItems = [
		{
			id: 'item-seed-dompet',
			code: 'ARV-7K2M',
			name: 'Dompet kulit cokelat',
			category: 'Dompet',
			description:
				'Dompet lipat kulit warna cokelat tua dengan jahitan rapi di tepi. Berisi kartu identitas dan STNK.',
			photoUrl: '/seed/dompet-kulit.jpg',
			status: 'hilang' as const,
			lastLocation: 'Kafe Kopi Kenangan, Jl. Sudirman',
			chronology:
				'Terakhir dipakai saat bayar kopi sekitar pukul 15.30 WIB. Baru sadar tidak ada di saku jaket saat sampai area parkir.',
			showWhatsapp: true,
			showInstagram: true,
			updatedOffsetMs: 2 * 60 * 60 * 1000
		},
		{
			id: 'item-seed-kunci',
			code: 'ARV-4N8P',
			name: 'Kunci motor',
			category: 'Kunci',
			description: 'Remote keyless motor warna hitam dengan ring gantungan logam hitam polos.',
			photoUrl: '/seed/kunci-motor.jpg',
			status: 'aman' as const,
			lastLocation: '',
			chronology: '',
			showWhatsapp: true,
			showInstagram: false,
			updatedOffsetMs: 24 * 60 * 60 * 1000
		},
		{
			id: 'item-seed-botol',
			code: 'ARV-9R3W',
			name: 'Botol minum hitam',
			category: 'Botol & Tumbler',
			description: 'Botol minum stainless hitam matte 600 ml dengan tutup ulir dan pegangan.',
			photoUrl: '/seed/botol-minum.jpg',
			status: 'aman' as const,
			lastLocation: '',
			chronology: '',
			showWhatsapp: true,
			showInstagram: true,
			updatedOffsetMs: 48 * 60 * 60 * 1000
		}
	];

	for (const entry of seedItems) {
		await db
			.insert(usedCodes)
			.values({ code: entry.code, createdAt: now })
			.onConflictDoNothing();

		const existing = await db.select().from(items).where(eq(items.code, entry.code)).limit(1);
		if (existing.length === 0) {
			const updatedAt = new Date(now.getTime() - entry.updatedOffsetMs);
			await db.insert(items).values({
				id: entry.id,
				userId: owner.id,
				code: entry.code,
				name: entry.name,
				category: entry.category,
				description: entry.description,
				photoUrl: entry.photoUrl,
				status: entry.status,
				lastLocation: entry.lastLocation,
				chronology: entry.chronology,
				showWhatsapp: entry.showWhatsapp,
				showInstagram: entry.showInstagram,
				createdAt: updatedAt,
				updatedAt
			});
			console.log(`[arvo] Barang seed dibuat: ${entry.name} (${entry.code}) [${entry.status}]`);
		}
	}

	const existingReport = await db
		.select()
		.from(reports)
		.where(eq(reports.id, 'report-seed-dompet-1'))
		.limit(1);

	if (existingReport.length === 0) {
		await db.insert(reports).values({
			id: 'report-seed-dompet-1',
			itemId: 'item-seed-dompet',
			finderName: 'Raka',
			locationFound: 'Meja kasir Kafe Kopi Kenangan',
			message: 'Dompetnya tadi ketemu di dekat kursi pojok, sudah saya titipkan ke barista di kasir.',
			isRead: false,
			createdAt: new Date(now.getTime() - 45 * 60 * 1000)
		});
		console.log('[arvo] Contoh laporan penemu dibuat.');
	}

	console.log('[arvo] Seed selesai.');
}

seed().catch((error) => {
	console.error('[arvo] Gagal menjalankan seed:', error);
	process.exit(1);
});
