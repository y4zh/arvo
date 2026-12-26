import { json } from '@sveltejs/kit';
import { formatZodErrors, getServerContext, requireApiUser } from '$lib/server/http';
import {
	deleteOwnerItem,
	getOwnerItemById,
	updateOwnerItem,
	updateOwnerItemStatus
} from '$lib/server/services/owner-items';
import { deleteUploadedPhotoByUrl, isAllowedPhotoUrl } from '$lib/server/storage/media';
import { itemInputSchema, statusToggleSchema } from '$lib/utils/validation';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	const { db } = getServerContext(event);
	const item = await getOwnerItemById(db, authCheck.user.id, event.params.id);
	if (!item) {
		return json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
	}

	return json({ item });
};

export const PATCH: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	let body: unknown;
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Format data tidak valid.' }, { status: 400 });
	}

	const { db, env } = getServerContext(event);

	// Support lightweight status-only updates as well as full item updates
	if (body && typeof body === 'object' && !('name' in body) && 'status' in body) {
		const parsedStatus = statusToggleSchema.safeParse(body);
		if (!parsedStatus.success) {
			return json(formatZodErrors(parsedStatus.error), { status: 400 });
		}
		const updated = await updateOwnerItemStatus(
			db,
			authCheck.user.id,
			event.params.id,
			parsedStatus.data.status,
			{
				lastLocation: parsedStatus.data.lastLocation,
				chronology: parsedStatus.data.chronology
			}
		);
		if (!updated) {
			return json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
		}
		return json({ item: updated });
	}

	const parsed = itemInputSchema.safeParse(body);
	if (!parsed.success) {
		return json(formatZodErrors(parsed.error), { status: 400 });
	}

	const nextPhotoUrl =
		parsed.data.photoUrl === undefined
			? undefined
			: parsed.data.photoUrl && isAllowedPhotoUrl(parsed.data.photoUrl.trim(), env)
				? parsed.data.photoUrl.trim()
				: null;

	const result = await updateOwnerItem(db, authCheck.user.id, event.params.id, {
		name: parsed.data.name,
		category: parsed.data.category,
		description: parsed.data.description,
		photoUrl: nextPhotoUrl,
		status: parsed.data.status,
		lastLocation: parsed.data.lastLocation,
		chronology: parsed.data.chronology,
		showWhatsapp: parsed.data.showWhatsapp,
		showInstagram: parsed.data.showInstagram
	});

	if (!result) {
		return json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
	}

	if (result.previousPhotoUrl) {
		await deleteUploadedPhotoByUrl(result.previousPhotoUrl, env, event.platform);
	}

	return json({ item: result.updated });
};

export const DELETE: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	const { db, env } = getServerContext(event);
	const deleted = await deleteOwnerItem(db, authCheck.user.id, event.params.id);
	if (!deleted) {
		return json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
	}

	await deleteUploadedPhotoByUrl(deleted.photoUrl, env, event.platform);
	return json({ ok: true });
};
