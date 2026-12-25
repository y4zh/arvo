import { json } from '@sveltejs/kit';
import { formatZodErrors, getServerContext, requireApiUser } from '$lib/server/http';
import { createOwnerItem, listOwnerItems } from '$lib/server/services/owner-items';
import { itemInputSchema } from '$lib/utils/validation';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	const { db } = getServerContext(event);
	const query = event.url.searchParams.get('q') || '';
	const data = await listOwnerItems(db, authCheck.user.id, query);
	return json(data);
};

export const POST: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	let body: unknown;
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Format data barang tidak valid.' }, { status: 400 });
	}

	const parsed = itemInputSchema.safeParse(body);
	if (!parsed.success) {
		return json(formatZodErrors(parsed.error), { status: 400 });
	}

	const { db } = getServerContext(event);
	const created = await createOwnerItem(db, authCheck.user.id, {
		name: parsed.data.name,
		category: parsed.data.category,
		description: parsed.data.description,
		photoUrl: parsed.data.photoUrl || null,
		status: parsed.data.status,
		lastLocation: parsed.data.lastLocation,
		chronology: parsed.data.chronology,
		showWhatsapp: parsed.data.showWhatsapp,
		showInstagram: parsed.data.showInstagram
	});

	return json({ item: created }, { status: 201 });
};
