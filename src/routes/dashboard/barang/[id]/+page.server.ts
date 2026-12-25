import { error, fail } from '@sveltejs/kit';
import { getPublicItemUrl } from '$lib/config/app';
import { getServerContext } from '$lib/server/http';
import { buildQrOnlySvg } from '$lib/server/qr/label-svg';
import { getOwnerItemById, updateOwnerItemStatus } from '$lib/server/services/owner-items';
import { listOwnerReports, markOwnerReportRead } from '$lib/server/services/reports';
import { statusToggleSchema } from '$lib/utils/validation';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const owner = event.locals.user!;
	const { db, env } = getServerContext(event);

	const item = await getOwnerItemById(db, owner.id, event.params.id);
	if (!item) {
		throw error(404, 'Barang tidak ditemukan.');
	}

	const itemReports = await listOwnerReports(db, owner.id, item.id);
	const publicQrUrl = getPublicItemUrl(item.code, `https://${env.PUBLIC_APP_DOMAIN}`);
	const qrSvg = buildQrOnlySvg(publicQrUrl);

	return {
		item: {
			id: item.id,
			code: item.code,
			name: item.name,
			category: item.category,
			description: item.description,
			photoUrl: item.photoUrl,
			status: item.status,
			lastLocation: item.lastLocation,
			chronology: item.chronology,
			showWhatsapp: item.showWhatsapp,
			showInstagram: item.showInstagram,
			updatedAt: item.updatedAt.toISOString()
		},
		publicQrUrl,
		qrSvg,
		reports: itemReports
	};
};

export const actions: Actions = {
	toggleStatus: async (event) => {
		const owner = event.locals.user!;
		const { db } = getServerContext(event);
		const formData = await event.request.formData();

		const parsed = statusToggleSchema.safeParse({
			status: String(formData.get('status') ?? '')
		});
		if (!parsed.success) {
			return fail(400, { error: 'Status barang tidak valid.' });
		}

		const updated = await updateOwnerItemStatus(db, owner.id, event.params.id, parsed.data.status);
		if (!updated) {
			return fail(404, { error: 'Barang tidak ditemukan.' });
		}

		return {
			statusUpdated: true,
			newStatus: updated.status
		};
	},

	markRead: async (event) => {
		const owner = event.locals.user!;
		const { db } = getServerContext(event);
		const formData = await event.request.formData();
		const reportId = String(formData.get('reportId') ?? '');

		if (!reportId) {
			return fail(400, { error: 'Laporan tidak valid.' });
		}

		const ok = await markOwnerReportRead(db, owner.id, reportId, true);
		if (!ok) {
			return fail(404, { error: 'Laporan tidak ditemukan.' });
		}

		return { reportMarkedRead: reportId };
	}
};
