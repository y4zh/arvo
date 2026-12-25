import { json } from '@sveltejs/kit';
import { getServerContext, requireApiUser } from '$lib/server/http';
import { listOwnerReports } from '$lib/server/services/reports';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	const { db } = getServerContext(event);
	const itemId = event.url.searchParams.get('itemId') || undefined;
	const reports = await listOwnerReports(db, authCheck.user.id, itemId);
	return json({ reports });
};
