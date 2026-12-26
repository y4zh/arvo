import { redirect } from '@sveltejs/kit';
import { applyAuthCookies, createAuth } from '$lib/server/auth';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const auth = await createAuth(event.platform, event.url.origin);
	try {
		const result = await auth.api.signOut({
			headers: event.request.headers,
			returnHeaders: true
		});
		applyAuthCookies(event.cookies, result.headers);
	} catch {
		// Ignore sign-out errors if session already expired
	}
	throw redirect(303, '/login');
};
