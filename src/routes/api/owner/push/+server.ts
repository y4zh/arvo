import { json } from '@sveltejs/kit';
import { isWebPushConfigured } from '$lib/server/env';
import { formatZodErrors, getServerContext, requireApiUser } from '$lib/server/http';
import {
	listOwnerPushSubscriptions,
	removeOwnerPushSubscription,
	saveOwnerPushSubscription
} from '$lib/server/services/profile';
import { pushSubscriptionSchema } from '$lib/utils/validation';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	const { db, env } = getServerContext(event);
	const configured = isWebPushConfigured(env);
	const subscriptions = await listOwnerPushSubscriptions(db, authCheck.user.id);

	return json({
		configured,
		publicKey: configured ? env.VAPID_PUBLIC_KEY : null,
		subscriptions
	});
};

export const POST: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	const { db, env } = getServerContext(event);
	if (!isWebPushConfigured(env)) {
		return json(
			{ error: 'Web Push belum aktif di server karena kunci VAPID belum diatur.' },
			{ status: 503 }
		);
	}

	let body: unknown;
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Data langganan push tidak valid.' }, { status: 400 });
	}

	const parsed = pushSubscriptionSchema.safeParse(body);
	if (!parsed.success) {
		return json(formatZodErrors(parsed.error), { status: 400 });
	}

	const userAgent = event.request.headers.get('user-agent') || 'Perangkat Browser';
	await saveOwnerPushSubscription(
		db,
		authCheck.user.id,
		{
			endpoint: parsed.data.endpoint,
			p256dh: parsed.data.keys.p256dh,
			auth: parsed.data.keys.auth
		},
		userAgent
	);

	return json({ ok: true }, { status: 201 });
};

export const DELETE: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	let body: { id?: string; endpoint?: string } = {};
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Permintaan hapus langganan tidak valid.' }, { status: 400 });
	}

	const { db } = getServerContext(event);
	const removed = await removeOwnerPushSubscription(db, authCheck.user.id, {
		id: typeof body.id === 'string' ? body.id : undefined,
		endpoint: typeof body.endpoint === 'string' ? body.endpoint : undefined
	});

	if (!removed) {
		return json({ error: 'Perangkat tidak ditemukan.' }, { status: 404 });
	}

	return json({ ok: true });
};
