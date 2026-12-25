import { fail } from '@sveltejs/kit';
import { formatZodErrors, getServerContext } from '$lib/server/http';
import { checkRateLimit, RATE_LIMIT_POLICIES } from '$lib/server/security/rate-limit';
import { getPublicItemByCode } from '$lib/server/services/public-items';
import { submitFinderReport } from '$lib/server/services/reports';
import { normalizeCodeInput } from '$lib/utils/code';
import { finderReportSchema } from '$lib/utils/validation';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { db, env } = getServerContext(event);
	const rl = await checkRateLimit(db, event.locals.clientIp, RATE_LIMIT_POLICIES.codeLookup);
	const searchedCode = normalizeCodeInput(event.params.code) || event.params.code.trim().toUpperCase();

	if (!rl.allowed) {
		return {
			appName: env.PUBLIC_APP_NAME,
			rateLimited: true,
			retryAfterSec: rl.retryAfterSec,
			found: false as const,
			searchedCode,
			item: null
		};
	}

	const item = await getPublicItemByCode(db, event.params.code);

	if (!item) {
		return {
			appName: env.PUBLIC_APP_NAME,
			rateLimited: false,
			retryAfterSec: 0,
			found: false as const,
			searchedCode,
			item: null
		};
	}

	return {
		appName: env.PUBLIC_APP_NAME,
		rateLimited: false,
		retryAfterSec: 0,
		found: true as const,
		searchedCode: item.code,
		item
	};
};

export const actions: Actions = {
	report: async (event) => {
		const { db, env } = getServerContext(event);
		const rl = await checkRateLimit(db, event.locals.clientIp, RATE_LIMIT_POLICIES.finderReport);

		const formData = await event.request.formData();
		const rawValues = {
			finderName: String(formData.get('finderName') ?? ''),
			locationFound: String(formData.get('locationFound') ?? ''),
			message: String(formData.get('message') ?? ''),
			website: String(formData.get('website') ?? '')
		};

		if (!rl.allowed) {
			return fail(429, {
				error: 'Terlalu banyak pengiriman dari koneksi ini. Tunggu beberapa menit lalu coba lagi.',
				values: {
					finderName: rawValues.finderName,
					locationFound: rawValues.locationFound,
					message: rawValues.message
				}
			});
		}

		const parsed = finderReportSchema.safeParse(rawValues);
		if (!parsed.success) {
			const formatted = formatZodErrors(parsed.error);
			return fail(400, {
				error: formatted.error,
				fieldErrors: formatted.fieldErrors,
				values: {
					finderName: rawValues.finderName,
					locationFound: rawValues.locationFound,
					message: rawValues.message
				}
			});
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
			return fail(404, {
				error: 'Kode barang tidak ditemukan.',
				values: {
					finderName: rawValues.finderName,
					locationFound: rawValues.locationFound,
					message: rawValues.message
				}
			});
		}

		return {
			success: true,
			message: 'Info temuan sudah terkirim ke pemilik barang. Terima kasih atas bantuan Anda.'
		};
	}
};
