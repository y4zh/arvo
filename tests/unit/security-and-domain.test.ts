import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { eq } from 'drizzle-orm';
import jsQR from 'jsqr';
import * as schema from '../../src/lib/server/db/schema';
import {
	CODE_ALPHABET,
	generateItemCode,
	isValidCanonicalCode,
	normalizeCodeInput
} from '../../src/lib/utils/code';
import {
	getPublicItemByCode,
	listPublicLostItems
} from '../../src/lib/server/services/public-items';
import {
	createOwnerItem,
	deleteOwnerItem,
	getOwnerItemById,
	updateOwnerItemStatus
} from '../../src/lib/server/services/owner-items';
import {
	listOwnerReports,
	markOwnerReportRead,
	submitFinderReport
} from '../../src/lib/server/services/reports';
import { checkRateLimit } from '../../src/lib/server/security/rate-limit';
import {
	buildA4SheetSvg,
	buildSingleLabelSvg,
	createQrMatrix
} from '../../src/lib/server/qr/label-svg';
import { detectImageTypeFromBytes } from '../../src/lib/server/storage/media';

describe('arvo domain, privacy, ownership, rate-limit, and QR invariants', () => {
	let client: ReturnType<typeof createClient>;
	let db: ReturnType<typeof drizzle<typeof schema>>;
	const now = new Date();

	beforeAll(async () => {
		client = createClient({ url: ':memory:' });
		db = drizzle(client, { schema });
		await migrate(db, { migrationsFolder: './drizzle' });

		// Seed Owner A & Owner B for isolation tests
		await db.insert(schema.user).values([
			{
				id: 'owner-a',
				name: 'Ilyas',
				displayName: 'Ilyas',
				email: 'ilyas@test.local',
				emailVerified: true,
				whatsappNumber: '6281234567890',
				instagramHandle: 'ilyaswilian',
				notifyPush: true,
				notifyEmail: true,
				createdAt: now,
				updatedAt: now
			},
			{
				id: 'owner-b',
				name: 'Budi',
				displayName: 'Budi',
				email: 'budi@test.local',
				emailVerified: true,
				whatsappNumber: '628999888777',
				instagramHandle: 'budi_test',
				notifyPush: false,
				notifyEmail: false,
				createdAt: now,
				updatedAt: now
			}
		]);
	});

	afterAll(() => {
		client?.close();
	});

	it('generates ARV-XXXX codes without ambiguous chars 0, O, 1, I and normalizes flexible inputs', () => {
		for (let i = 0; i < 200; i++) {
			const code = generateItemCode();
			expect(isValidCanonicalCode(code)).toBe(true);
			expect(code).toMatch(/^ARV-[2-9A-HJ-NP-Z]{4}$/);
			const suffix = code.slice(4);
			expect(suffix).not.toMatch(/[0O1I]/);
			for (const ch of suffix) {
				expect(CODE_ALPHABET).toContain(ch);
			}
		}

		expect(normalizeCodeInput('arv-7k2m')).toBe('ARV-7K2M');
		expect(normalizeCodeInput('  arv 7k2m ')).toBe('ARV-7K2M');
		expect(normalizeCodeInput('arv7k2m')).toBe('ARV-7K2M');
		expect(normalizeCodeInput('7k2m')).toBe('ARV-7K2M');
		expect(normalizeCodeInput('ARV-7K2M')).toBe('ARV-7K2M');
	});

	it('enforces server-side privacy: Aman items never expose contacts, Hilang items expose toggled contacts only', async () => {
		const safeItem = await createOwnerItem(db, 'owner-a', {
			name: 'Kunci motor',
			category: 'Kunci',
			description: 'Kunci keyless hitam',
			photoUrl: null,
			status: 'aman',
			lastLocation: 'Lokasi rahasia',
			chronology: 'Kronologi rahasia',
			showWhatsapp: true,
			showInstagram: true
		});

		const lostItem = await createOwnerItem(db, 'owner-a', {
			name: 'Dompet kulit',
			category: 'Dompet',
			description: 'Dompet cokelat',
			photoUrl: null,
			status: 'hilang',
			lastLocation: 'Kafe Sudirman',
			chronology: 'Tertinggal sore tadi',
			showWhatsapp: true,
			showInstagram: true
		});

		// Public home list ONLY shows Hilang items
		const publicLost = await listPublicLostItems(db);
		expect(publicLost.map((i) => i.code)).toContain(lostItem.code);
		expect(publicLost.map((i) => i.code)).not.toContain(safeItem.code);

		// Safe item payload contains ZERO contacts
		const safePayload = await getPublicItemByCode(db, safeItem.code);
		expect(safePayload).not.toBeNull();
		expect(safePayload?.status).toBe('aman');
		const safeSerialized = JSON.stringify(safePayload);
		expect(safeSerialized).not.toContain('6281234567890');
		expect(safeSerialized).not.toContain('ilyaswilian');
		expect(safeSerialized).not.toContain('wa.me');
		expect(safeSerialized).not.toContain('instagram');
		expect(safeSerialized).not.toContain('Lokasi rahasia');

		// Lost item payload exposes wa.me with item name & code and Instagram handle
		const lostPayload = await getPublicItemByCode(db, lostItem.code);
		expect(lostPayload?.status).toBe('hilang');
		if (lostPayload?.status === 'hilang') {
			expect(lostPayload.contacts.whatsappUrl).toContain('https://wa.me/6281234567890');
			expect(decodeURIComponent(lostPayload.contacts.whatsappUrl || '')).toContain(lostItem.name);
			expect(decodeURIComponent(lostPayload.contacts.whatsappUrl || '')).toContain(lostItem.code);
			expect(lostPayload.contacts.instagramHandle).toBe('ilyaswilian');
			expect(lostPayload.contacts.instagramUrl).toBe('https://instagram.com/ilyaswilian');
		}

		// Switching Hilang -> Aman immediately strips all contacts
		await updateOwnerItemStatus(db, 'owner-a', lostItem.id, 'aman');
		const afterSafe = await getPublicItemByCode(db, lostItem.code);
		expect(afterSafe?.status).toBe('aman');
		expect(JSON.stringify(afterSafe)).not.toContain('6281234567890');
		expect(JSON.stringify(afterSafe)).not.toContain('ilyaswilian');
	});

	it('enforces owner isolation across items and reports and preserves deleted codes', async () => {
		const itemA = await createOwnerItem(db, 'owner-a', {
			name: 'Earbuds putih',
			category: 'Elektronik',
			description: 'Casing putih',
			photoUrl: null,
			status: 'aman',
			lastLocation: '',
			chronology: '',
			showWhatsapp: true,
			showInstagram: true
		});

		// Owner B cannot read, mutate, or delete Owner A's item
		expect(await getOwnerItemById(db, 'owner-b', itemA.id)).toBeNull();
		expect(await updateOwnerItemStatus(db, 'owner-b', itemA.id, 'hilang')).toBeNull();
		expect(await deleteOwnerItem(db, 'owner-b', itemA.id)).toBeNull();

		// Submit a valid finder report for Owner A's item
		const reportRes = await submitFinderReport({
			db,
			env: {
				DATABASE_URL: ':memory:',
				PUBLIC_APP_NAME: 'arvo',
				PUBLIC_APP_DOMAIN: 'arvo.ilyaswilian.web.id'
			},
			rawCode: itemA.code,
			finderName: 'Dina',
			locationFound: 'Lobi kantor',
			message: 'Ditemukan di dekat resepsionis.',
			honeypot: ''
		});
		expect(reportRes.ok).toBe(true);
		expect(reportRes.notifications?.push.configured).toBe(false);
		expect(reportRes.notifications?.email.configured).toBe(false);

		// Owner B cannot see or mark Owner A's report as read
		expect(await listOwnerReports(db, 'owner-b')).toHaveLength(0);
		expect(await markOwnerReportRead(db, 'owner-b', reportRes.reportId!)).toBe(false);

		// Owner A can see and mark read
		const reportsA = await listOwnerReports(db, 'owner-a', itemA.id);
		expect(reportsA).toHaveLength(1);
		expect(await markOwnerReportRead(db, 'owner-a', reportRes.reportId!)).toBe(true);

		// Honeypot submission does not persist a report
		const spamRes = await submitFinderReport({
			db,
			env: {
				DATABASE_URL: ':memory:',
				PUBLIC_APP_NAME: 'arvo',
				PUBLIC_APP_DOMAIN: 'arvo.ilyaswilian.web.id'
			},
			rawCode: itemA.code,
			finderName: 'Bot',
			locationFound: 'Spam',
			message: 'Buy crypto now',
			honeypot: 'https://spam.example'
		});
		expect(spamRes.honeypotTriggered).toBe(true);
		expect(await listOwnerReports(db, 'owner-a', itemA.id)).toHaveLength(1);

		// Owner A deletes item -> removed from items, code preserved permanently in used_codes
		const deleted = await deleteOwnerItem(db, 'owner-a', itemA.id);
		expect(deleted?.code).toBe(itemA.code);
		expect(await getOwnerItemById(db, 'owner-a', itemA.id)).toBeNull();
		const [reserved] = await db
			.select()
			.from(schema.usedCodes)
			.where(eq(schema.usedCodes.code, itemA.code));
		expect(reserved?.code).toBe(itemA.code);
	});

	it('enforces per-IP rate limiting and image magic-byte validation', async () => {
		const policy = { scope: 'test-rl', limit: 3, windowMs: 60_000 };
		expect((await checkRateLimit(db, '203.0.113.10', policy)).allowed).toBe(true);
		expect((await checkRateLimit(db, '203.0.113.10', policy)).allowed).toBe(true);
		expect((await checkRateLimit(db, '203.0.113.10', policy)).allowed).toBe(true);
		const fourth = await checkRateLimit(db, '203.0.113.10', policy);
		expect(fourth.allowed).toBe(false);
		expect(fourth.retryAfterSec).toBeGreaterThan(0);

		// Different IP is unaffected
		expect((await checkRateLimit(db, '203.0.113.11', policy)).allowed).toBe(true);

		// Magic bytes validation rejects spoofed text files
		expect(detectImageTypeFromBytes(new TextEncoder().encode('<script>alert(1)</script>'))).toBeNull();
		expect(
			detectImageTypeFromBytes(
				new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
			)
		).toEqual({ mime: 'image/png', ext: 'png' });
	});

	it('produces scannable QR codes targeting /b/[code] and accurate 3x3, 5x5, and A4 6-label SVGs', () => {
		const targetUrl = 'https://arvo.ilyaswilian.web.id/b/ARV-7K2M';
		const matrix = createQrMatrix(targetUrl);

		// Render matrix to RGBA buffer with 4-module white quiet zone and scan via jsQR
		const scale = 6;
		const quiet = 4;
		const dim = (matrix.size + quiet * 2) * scale;
		const rgba = new Uint8ClampedArray(dim * dim * 4);
		rgba.fill(255);

		for (let r = 0; r < matrix.size; r++) {
			for (let c = 0; c < matrix.size; c++) {
				if (matrix.data[r * matrix.size + c]) {
					for (let dy = 0; dy < scale; dy++) {
						for (let dx = 0; dx < scale; dx++) {
							const px = (c + quiet) * scale + dx;
							const py = (r + quiet) * scale + dy;
							const idx = (py * dim + px) * 4;
							rgba[idx] = 23;
							rgba[idx + 1] = 32;
							rgba[idx + 2] = 28;
							rgba[idx + 3] = 255;
						}
					}
				}
			}
		}

		const decoded = jsQR(rgba, dim, dim);
		expect(decoded).not.toBeNull();
		expect(decoded?.data).toBe(targetUrl);

		const svg3x3 = buildSingleLabelSvg({
			url: targetUrl,
			code: 'ARV-7K2M',
			domain: 'arvo.ilyaswilian.web.id',
			size: '3x3'
		});
		expect(svg3x3).toContain('width="30mm" height="30mm"');
		expect(svg3x3).toContain('ARV-7K2M');
		expect(svg3x3).toContain('Scan jika menemukan barang ini');
		expect(svg3x3).toContain('arvo.ilyaswilian.web.id');

		const svg5x5 = buildSingleLabelSvg({
			url: targetUrl,
			code: 'ARV-7K2M',
			domain: 'arvo.ilyaswilian.web.id',
			size: '5x5'
		});
		expect(svg5x5).toContain('width="50mm" height="50mm"');

		const a4Sheet = buildA4SheetSvg({
			url: targetUrl,
			code: 'ARV-7K2M',
			itemName: 'Dompet kulit cokelat',
			domain: 'arvo.ilyaswilian.web.id',
			size: '3x3'
		});
		expect(a4Sheet).toContain('width="210mm" height="297mm"');
		expect((a4Sheet.match(/stroke-dasharray=/g) || []).length).toBe(6);
	});
});
