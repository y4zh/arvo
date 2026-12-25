import { json } from '@sveltejs/kit';
import { formatZodErrors, getServerContext } from '$lib/server/http';
import { checkRateLimit, RATE_LIMIT_POLICIES } from '$lib/server/security/rate-limit';
import { submitFinderReport } from '$lib/server/services/reports';
import { finderReportSchema } from '$lib/utils/validation';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const { db, env } = getServerContext(event);
	const rl = await checkRateLimit(db, event.locals.clientIp, RATE_LIMIT_POLICIES.finderReport);

	if (!rl.allowed) {
		return json(
			{ error: 'Terlalu banyak laporan dari koneksi ini. Tunggu beberapa menit lalu coba lagi.' },
			{
				status: 429,
				headers: { 'Retry-After': String(rl.retryAfterSec) }
			}
		);
	}

	let body: unknown;
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Format data laporan tidak valid.' }, { status: 400 });
	}

	const parsed = finderReportSchema.safeParse(body);
	if (!parsed.success) {
		return json(formatZodErrors(parsed.error), { status: 400 });
	}

	const result = await submitFinderReport({
		db,
		env,
		rawCode: event.params.code,
		finderName: parsed.data.finderName,
		locationFound: parsed.data.locationFound,
		message: parsed.data.message,
		honeypot: parsed.data.website
	});

	if (!result.ok) {
		return json({ error: 'Kode barang tidak ditemukan.' }, { status: 404 });
	}

	return json(
		{
			ok: true,
			message: 'Info temuan berhasil dikirim ke pemilik.'
		},
		{ status: 201 }
	);
};
