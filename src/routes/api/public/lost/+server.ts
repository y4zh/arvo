import { json } from '@sveltejs/kit';
import { getServerContext } from '$lib/server/http';
import { listPublicLostItems } from '$lib/server/services/public-items';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const { db } = getServerContext(event);
	const items = await listPublicLostItems(db);
	return json({ items });
};
