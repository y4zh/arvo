import { expect, test } from '@playwright/test';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

const OWNER_EMAIL = process.env.SEED_OWNER_EMAIL || 'ilyas@arvo.local';
const OWNER_PASSWORD = process.env.SEED_OWNER_PASSWORD || 'ArvoDev!2026';
const OWNER_WA = '6281234567890';
const OWNER_IG = 'ilyas.dev';

async function assertNoEmDashOrHorizontalOverflow(page: import('@playwright/test').Page) {
	const bodyText = await page.locator('body').innerText();
	expect(bodyText).not.toContain('—');
	expect(bodyText).not.toContain('–');

	const overflow = await page.evaluate(() => {
		return document.documentElement.scrollWidth - document.documentElement.clientWidth;
	});
	expect(overflow).toBeLessThanOrEqual(2);
}

test.describe.serial('arvo E2E verification (flows a through g)', () => {
	test('a. Home page shows ONLY Hilang items and supports flexible manual code lookup', async ({
		page
	}) => {
		await page.goto('/');
		await expect(page.getByRole('heading', { name: /Nemu barang berstiker QR/i })).toBeVisible();

		// Real arvo logo is rendered
		const logo = page.locator('header img[src="/logo-arvo.jpg"]');
		await expect(logo).toBeVisible();

		// Lost wallet IS displayed
		await expect(page.getByText('Dompet kulit cokelat')).toBeVisible();
		await expect(page.getByText('ARV-7K2M')).toBeVisible();

		// Safe items MUST NOT appear on public home
		await expect(page.getByText('Kunci motor')).toHaveCount(0);
		await expect(page.getByText('Botol minum hitam')).toHaveCount(0);
		await expect(page.getByText('ARV-4N8P')).toHaveCount(0);
		await expect(page.getByText('ARV-9R3W')).toHaveCount(0);

		await assertNoEmDashOrHorizontalOverflow(page);

		// Flexible manual lookup: lowercase, space, no hyphen ("arv 7k2m")
		await page.getByLabel(/Kode barang/i).fill('  arv 7k2m ');
		await page.getByRole('button', { name: 'Cari barang' }).click();
		await expect(page).toHaveURL(/\/b\/ARV-7K2M$/);
	});

	test('b. Safe item page (/b/ARV-4N8P) leaks ZERO WhatsApp or Instagram in HTML, DOM, or network payload', async ({
		page,
		request
	}) => {
		const response = await page.goto('/b/ARV-4N8P');
		expect(response?.status()).toBe(200);

		const html = await response!.text();
		expect(html).not.toContain(OWNER_WA);
		expect(html).not.toContain('081234567890');
		expect(html).not.toContain('wa.me');
		expect(html).not.toContain(OWNER_IG);
		expect(html).not.toContain('instagram.com');

		// Verify SvelteKit __data.json payload has zero owner contacts
		const dataJsonRes = await request.get('/b/ARV-4N8P/__data.json');
		expect(dataJsonRes.ok()).toBe(true);
		const dataJsonText = await dataJsonRes.text();
		expect(dataJsonText).not.toContain(OWNER_WA);
		expect(dataJsonText).not.toContain('wa.me');
		expect(dataJsonText).not.toContain(OWNER_IG);
		expect(dataJsonText).not.toContain('instagram');

		// Verify public JSON API also strips all contacts
		const apiRes = await request.get('/api/public/items/ARV-4N8P');
		expect(apiRes.status()).toBe(200);
		const apiText = await apiRes.text();
		expect(apiText).not.toContain(OWNER_WA);
		expect(apiText).not.toContain('wa.me');
		expect(apiText).not.toContain(OWNER_IG);
		expect(apiText).not.toContain('instagram');

		// Visible UI check: photo, name, code, owner first name, report form; NO contact buttons
		await expect(page.getByRole('heading', { name: 'Kunci motor' })).toBeVisible();
		await expect(page.getByText('Milik Ilyas')).toBeVisible();
		await expect(page.getByText('Kontak pemilik disembunyikan saat Aman')).toBeVisible();
		await expect(page.getByRole('link', { name: /WhatsApp/i })).toHaveCount(0);
		await expect(page.getByRole('link', { name: /Instagram/i })).toHaveCount(0);

		await assertNoEmDashOrHorizontalOverflow(page);
	});

	test('c. Lost item page (/b/ARV-7K2M) shows lost banner, location, chronology, and sticky WhatsApp + Instagram buttons', async ({
		page
	}) => {
		await page.goto('/b/ARV-7K2M');

		await expect(page.getByText('Barang ini dilaporkan hilang')).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Dompet kulit cokelat' })).toBeVisible();
		await expect(page.getByText('Kafe Kopi Kenangan, Jl. Sudirman')).toBeVisible();
		await expect(page.getByText(/Terakhir dipakai saat bayar kopi/i)).toBeVisible();

		const waLink = page.getByRole('link', { name: /Chat WhatsApp/i });
		await expect(waLink).toBeVisible();
		const waHref = (await waLink.getAttribute('href')) || '';
		expect(waHref).toContain(`https://wa.me/${OWNER_WA}?text=`);
		expect(decodeURIComponent(waHref)).toContain('Dompet kulit cokelat');
		expect(decodeURIComponent(waHref)).toContain('ARV-7K2M');

		const igLink = page.getByRole('link', { name: new RegExp(`@${OWNER_IG}`, 'i') });
		await expect(igLink).toBeVisible();
		expect(await igLink.getAttribute('href')).toBe(`https://instagram.com/${OWNER_IG}`);

		await assertNoEmDashOrHorizontalOverflow(page);
	});

	test('d. Unknown code shows clear Indonesian error without leaking code history', async ({
		page
	}) => {
		await page.goto('/b/ARV-ZZZZ');

		await expect(page.getByRole('heading', { name: 'Kode tidak ditemukan' })).toBeVisible();
		await expect(page.getByText(/Periksa lagi kode pada stiker/i)).toBeVisible();
		await expect(page.getByText('ARV-ZZZZ')).toBeVisible();
		await expect(page.getByRole('link', { name: 'Coba lagi' })).toBeVisible();

		await assertNoEmDashOrHorizontalOverflow(page);
	});

	test('e. Owner login, dashboard, add item as Hilang, switch to Aman (contacts vanish), and delete item', async ({
		page,
		request
	}) => {
		// Public registration must be blocked
		const signUpAttempt = await request.post('/api/auth/sign-up/email', {
			data: { email: 'hacker@example.com', password: 'Password123!', name: 'Hacker' }
		});
		expect(signUpAttempt.status()).toBe(403);

		// Unauthenticated access to /dashboard redirects to /login
		await page.goto('/dashboard');
		await expect(page).toHaveURL(/\/login$/);

		// Login as seeded dev owner
		await page.getByLabel('Email').fill(OWNER_EMAIL);
		await page.getByLabel('Kata sandi', { exact: true }).fill(OWNER_PASSWORD);
		await page.getByRole('button', { name: 'Masuk dasbor' }).click();
		await expect(page).toHaveURL(/\/dashboard$/);

		await expect(page.getByRole('heading', { name: 'Barang saya' })).toBeVisible();
		await expect(page.getByText('Dompet kulit cokelat')).toBeVisible();
		await expect(page.getByText('Kunci motor')).toBeVisible();
		await expect(page.getByText('Botol minum hitam')).toBeVisible();
		await assertNoEmDashOrHorizontalOverflow(page);

		// Add a new item in Hilang status
		await page.getByRole('link', { name: 'Tambah' }).click();
		await expect(page).toHaveURL(/\/dashboard\/barang\/baru$/);

		await page.getByLabel(/Nama barang/i).fill('Tas ransel uji');
		await page.getByLabel(/Kategori/i).selectOption('Tas');
		await page.getByLabel(/Deskripsi singkat/i).fill('Tas kanvas abu gelap untuk uji alur.');
		await page.locator('fieldset label', { hasText: 'Hilang' }).click();
		await page.getByLabel(/Lokasi terakhir terlihat/i).fill('Stasiun MRT Bundaran HI');
		await page.getByLabel(/Kronologi singkat/i).fill('Tertinggal di bangku peron.');
		await page.getByRole('button', { name: /Simpan & buat kode QR/i }).click();

		// Lands on Screen 8: Detail Barang & QR
		await expect(page).toHaveURL(/\/dashboard\/barang\/(?!baru$)[^/]+$/);
		const detailUrl = page.url();
		const codeEl = page.locator('header p.item-code');
		const createdCode = (await codeEl.innerText()).trim();
		expect(createdCode).toMatch(/^ARV-[2-9A-HJ-NP-Z]{4}$/);

		// Verify public page shows Hilang + contacts
		await page.goto(`/b/${createdCode}`);
		await expect(page.getByText('Barang ini dilaporkan hilang')).toBeVisible();
		await expect(page.getByRole('link', { name: /Chat WhatsApp/i })).toBeVisible();

		// Switch status Hilang -> Aman from owner detail page
		await page.goto(detailUrl);
		await page.getByRole('button', { name: 'Tandai sebagai Aman' }).click();
		await expect(page.getByText('Tandai sebagai Hilang')).toBeVisible();

		// Reload public page and prove contacts immediately vanished from HTML & DOM
		const afterSafeRes = await page.goto(`/b/${createdCode}`);
		const afterSafeHtml = await afterSafeRes!.text();
		expect(afterSafeHtml).not.toContain(OWNER_WA);
		expect(afterSafeHtml).not.toContain(OWNER_IG);
		expect(afterSafeHtml).not.toContain('wa.me');
		await expect(page.getByText('Kontak pemilik disembunyikan saat Aman')).toBeVisible();
		await expect(page.getByRole('link', { name: /Chat WhatsApp/i })).toHaveCount(0);

		// Delete test item via Edit page ConfirmDialog to leave DB clean
		await page.goto(`${detailUrl}/ubah`);
		await page.getByRole('button', { name: 'Hapus barang ini' }).click();
		await expect(page.getByRole('heading', { name: /Hapus "Tas ransel uji"\?/i })).toBeVisible();
		await page.getByRole('button', { name: 'Ya, hapus permanen' }).click();
		await expect(page).toHaveURL(/\/dashboard$/);

		// Deleted code now shows Kode tidak ditemukan
		await page.goto(`/b/${createdCode}`);
		await expect(page.getByRole('heading', { name: 'Kode tidak ditemukan' })).toBeVisible();
	});

	test('f. Finder submits report and it appears in owner dashboard reports inbox', async ({
		page
	}) => {
		const uniqueLocation = `Pos Satpam Gedung A ${Date.now()}`;
		const uniqueMessage = 'Kunci motornya ditemukan dekat lift lantai 1, sudah saya amankan.';

		await page.goto('/b/ARV-4N8P');
		await page.getByLabel(/Nama Anda/i).fill('Sinta');
		await page.getByLabel(/Lokasi ditemukan/i).fill(uniqueLocation);
		await page.getByLabel(/Pesan singkat/i).fill(uniqueMessage);
		await page.getByRole('button', { name: 'Kirim info ke pemilik' }).click();

		await expect(page.getByText('Info berhasil dikirim')).toBeVisible();

		// Login and inspect /dashboard/laporan
		await page.goto('/login');
		await page.getByLabel('Email').fill(OWNER_EMAIL);
		await page.getByLabel('Kata sandi', { exact: true }).fill(OWNER_PASSWORD);
		await page.getByRole('button', { name: 'Masuk dasbor' }).click();
		await expect(page).toHaveURL(/\/dashboard$/);

		await page.getByRole('link', { name: /Laporan/i }).click();
		await expect(page).toHaveURL(/\/dashboard\/laporan$/);
		await expect(page.getByText(uniqueLocation)).toBeVisible();
		await expect(page.getByText(uniqueMessage)).toBeVisible();

		// Mark the new report as read
		const reportCard = page.locator('li', { hasText: uniqueLocation });
		await reportCard.getByRole('button', { name: 'Tandai sudah dibaca' }).click();
		await expect(reportCard.getByText('Sudah dibaca')).toBeVisible();

		await assertNoEmDashOrHorizontalOverflow(page);
	});

	test('g. QR label preview and printable 6-label A4 sheet render cleanly and scan to /b/[code]', async ({
		page
	}) => {
		// Login as owner
		await page.goto('/login');
		await page.getByLabel('Email').fill(OWNER_EMAIL);
		await page.getByLabel('Kata sandi', { exact: true }).fill(OWNER_PASSWORD);
		await page.getByRole('button', { name: 'Masuk dasbor' }).click();
		await expect(page).toHaveURL(/\/dashboard$/);

		// Open seeded Dompet item detail page
		await page.getByRole('link', { name: /Dompet kulit cokelat/i }).click();
		await expect(page).toHaveURL(/\/dashboard\/barang\/item-seed-dompet$/);

		// Capture screenshot of rendered QR SVG element and decode with jsQR
		const qrBox = page.locator('[aria-label="Kode QR untuk ARV-7K2M"]');
		await expect(qrBox).toBeVisible();
		const qrPngBuffer = await qrBox.screenshot({ type: 'png' });
		const decodedPng = PNG.sync.read(qrPngBuffer);
		const scanned = jsQR(
			new Uint8ClampedArray(decodedPng.data),
			decodedPng.width,
			decodedPng.height
		);
		expect(scanned).not.toBeNull();
		expect(scanned?.data).toBe('https://arvo.ilyaswilian.web.id/b/ARV-7K2M');

		// Visit printable 6-label A4 sheet page (Screen 9)
		await page.getByRole('link', { name: 'Lembar cetak 6 stiker A4' }).click();
		await expect(page).toHaveURL(/\/dashboard\/barang\/item-seed-dompet\/label$/);
		await expect(page.getByText('Scan jika menemukan barang ini')).toHaveCount(6);
		await expect(page.getByText('arvo.ilyaswilian.web.id')).toHaveCount(6);

		// Toggle 5x5 cm size
		await page.getByRole('button', { name: 'Sedang 5x5 cm' }).click();
		await expect(page.getByText(/Lembar A4 \| 6 label ukuran 5x5 cm/i)).toBeVisible();

		// Verify authenticated SVG download endpoints return valid 3x3, 5x5, and A4 SVGs
		const single3x3Res = await page.request.get(
			'/api/owner/items/item-seed-dompet/label?size=3x3&download=1'
		);
		expect(single3x3Res.status()).toBe(200);
		const single3x3Svg = await single3x3Res.text();
		expect(single3x3Svg).toContain('width="30mm" height="30mm"');
		expect(single3x3Svg).toContain('ARV-7K2M');

		const sheetA4Res = await page.request.get(
			'/api/owner/items/item-seed-dompet/label?size=5x5&sheet=1&download=1'
		);
		expect(sheetA4Res.status()).toBe(200);
		const sheetA4Svg = await sheetA4Res.text();
		expect(sheetA4Svg).toContain('width="210mm" height="297mm"');
		expect((sheetA4Svg.match(/stroke-dasharray=/g) || []).length).toBe(6);

		// Also check Profil page renders honestly without faking unconfigured push/email
		await page.goto('/dashboard/profil');
		await expect(page.getByRole('heading', { name: /Profil & kontak/i })).toBeVisible();
		await expect(page.getByText(/VAPID_PUBLIC_KEY dan VAPID_PRIVATE_KEY belum diatur/i)).toBeVisible();
		await expect(page.getByText(/RESEND_API_KEY belum diatur/i)).toBeVisible();
		await assertNoEmDashOrHorizontalOverflow(page);
	});

	test('h. Security boundaries: owner APIs reject unauthenticated requests and photo upload validates file bytes', async ({
		page,
		request
	}) => {
		// Unauthenticated access to owner APIs must return 401
		expect((await request.get('/api/owner/items')).status()).toBe(401);
		expect((await request.get('/api/owner/reports')).status()).toBe(401);
		expect((await request.get('/api/owner/profile')).status()).toBe(401);
		expect((await request.post('/api/owner/upload')).status()).toBe(401);

		// Login as owner and verify spoofed text file uploaded as image/png is rejected by server magic-byte check
		await page.goto('/login');
		await page.getByLabel('Email').fill(OWNER_EMAIL);
		await page.getByLabel('Kata sandi', { exact: true }).fill(OWNER_PASSWORD);
		await page.getByRole('button', { name: 'Masuk dasbor' }).click();
		await expect(page).toHaveURL(/\/dashboard$/);

		const spoofRes = await page.request.post('/api/owner/upload', {
			multipart: {
				photo: {
					name: 'evil.png',
					mimeType: 'image/png',
					buffer: Buffer.from('not-really-a-png-file')
				}
			}
		});
		expect(spoofRes.status()).toBe(400);
	});
});
