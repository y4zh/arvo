import { json } from '@sveltejs/kit';
import { formatZodErrors, getServerContext, requireApiUser } from '$lib/server/http';
import { getOwnerProfile, updateOwnerProfile } from '$lib/server/services/profile';
import { ownerProfileSchema } from '$lib/utils/validation';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	const { db } = getServerContext(event);
	const profile = await getOwnerProfile(db, authCheck.user.id);
	if (!profile) {
		return json({ error: 'Profil tidak ditemukan.' }, { status: 404 });
	}

	return json({ profile });
};

export const PATCH: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	let body: unknown;
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Format data profil tidak valid.' }, { status: 400 });
	}

	const parsed = ownerProfileSchema.safeParse(body);
	if (!parsed.success) {
		return json(formatZodErrors(parsed.error), { status: 400 });
	}

	const { db } = getServerContext(event);
	const profile = await updateOwnerProfile(db, authCheck.user.id, parsed.data);
	return json({ profile });
};
