import { fail, redirect } from '@sveltejs/kit';
import { getServerContext } from '$lib/server/http';
import { checkRateLimit, RATE_LIMIT_POLICIES } from '$lib/server/security/rate-limit';
import { listPublicLostItems } from '$lib/server/services/public-items';
import { normalizeCodeInput } from '$lib/utils/code';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { db, env } = getServerContext(event);
	const lostItems = await listPublicLostItems(db);

	return {
		appName: env.PUBLIC_APP_NAME,
		appDomain: env.PUBLIC_APP_DOMAIN,
		isLoggedIn: Boolean(event.locals.user),
		lostItems
	};
};

export const actions: Actions = {
	lookup: async (event) => {
		const { db } = getServerContext(event);
		const rl = await checkRateLimit(db, event.locals.clientIp, RATE_LIMIT_POLICIES.codeLookup);
		if (!rl.allowed) {
			return fail(429, {
				error: 'Terlalu banyak pencarian kode. Tunggu sebentar lalu coba lagi.',
				codeInput: ''
			});
		}

		const formData = await event.request.formData();
		const rawCode = String(formData.get('code') ?? '').trim();

		if (!rawCode) {
			return fail(400, {
				error: 'Masukkan kode barang yang tertera di bawah QR pada stiker.',
				codeInput: ''
			});
		}

		const normalized = normalizeCodeInput(rawCode);
		throw redirect(303, `/b/${encodeURIComponent(normalized)}`);
	}
};
