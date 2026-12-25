import { fail } from '@sveltejs/kit';
import { getServerContext } from '$lib/server/http';
import { listOwnerReports, markOwnerReportRead } from '$lib/server/services/reports';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const owner = event.locals.user!;
	const { db } = getServerContext(event);

	const reports = await listOwnerReports(db, owner.id);
	return { reports };
};

export const actions: Actions = {
	markRead: async (event) => {
		const owner = event.locals.user!;
		const { db } = getServerContext(event);
		const formData = await event.request.formData();
		const reportId = String(formData.get('reportId') ?? '');

		if (!reportId) {
			return fail(400, { error: 'ID laporan tidak valid.' });
		}

		const ok = await markOwnerReportRead(db, owner.id, reportId, true);
		if (!ok) {
			return fail(404, { error: 'Laporan tidak ditemukan.' });
		}

		return { markedId: reportId };
	}
};
