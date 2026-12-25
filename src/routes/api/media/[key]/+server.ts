import { eq } from 'drizzle-orm';
import { items } from '$lib/server/db/schema';
import { getServerContext } from '$lib/server/http';
import { isValidMediaKey, readUploadedPhoto } from '$lib/server/storage/media';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const key = event.params.key;
	if (!isValidMediaKey(key)) {
		return new Response('Foto tidak ditemukan.', { status: 404 });
	}

	const { env, db } = getServerContext(event);
	const expectedUrl = `/api/media/${key}`;

	// Ensure unauthenticated callers can only fetch photos actually linked to an active item
	const [linked] = await db
		.select({ id: items.id })
		.from(items)
		.where(eq(items.photoUrl, expectedUrl))
		.limit(1);

	if (!linked && !event.locals.user) {
		return new Response('Foto tidak ditemukan.', { status: 404 });
	}

	const file = await readUploadedPhoto(key, env, event.platform);
	if (!file) {
		return new Response('Foto tidak ditemukan.', { status: 404 });
	}

	return new Response(new Uint8Array(file.bytes), {
		status: 200,
		headers: {
			'Content-Type': file.contentType,
			'Cache-Control': linked ? 'public, max-age=31536000, immutable' : 'private, no-store',
			'X-Content-Type-Options': 'nosniff'
		}
	});
};
