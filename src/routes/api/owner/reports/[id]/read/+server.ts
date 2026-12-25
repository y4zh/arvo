import { json } from '@sveltejs/kit';
import { getServerContext, requireApiUser } from '$lib/server/http';
import { markOwnerReportRead } from '$lib/server/services/reports';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	let isRead = true;
	try {
		const body = await event.request.json();
		if (typeof body?.isRead === 'boolean') {
			isRead = body.isRead;
		}
	} catch {
		// Default to marking as read
	}

	const { db } = getServerContext(event);
	const ok = await markOwnerReportRead(db, authCheck.user.id, event.params.id, isRead);
	if (!ok) {
		return json({ error: 'Laporan tidak ditemukan.' }, { status: 404 });
	}

	return json({ ok: true, isRead });
};
