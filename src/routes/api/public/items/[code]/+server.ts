import { json } from '@sveltejs/kit';
import { getServerContext } from '$lib/server/http';
import { checkRateLimit, RATE_LIMIT_POLICIES } from '$lib/server/security/rate-limit';
import { getPublicItemByCode } from '$lib/server/services/public-items';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const { db } = getServerContext(event);
	const rl = await checkRateLimit(db, event.locals.clientIp, RATE_LIMIT_POLICIES.codeLookup);

	if (!rl.allowed) {
		return json(
			{ error: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' },
			{
				status: 429,
				headers: { 'Retry-After': String(rl.retryAfterSec) }
			}
		);
	}

	const item = await getPublicItemByCode(db, event.params.code);
	if (!item) {
		return json({ error: 'Kode barang tidak ditemukan.' }, { status: 404 });
	}

	return json({ item });
};
