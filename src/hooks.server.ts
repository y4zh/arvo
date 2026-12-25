import { building } from '$app/environment';
import type { Handle } from '@sveltejs/kit';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { eq } from 'drizzle-orm';
import { createAuth } from '$lib/server/auth';
import { getDb } from '$lib/server/db';
import { user } from '$lib/server/db/schema';
import { getRuntimeEnv } from '$lib/server/env';
import { extractClientIp } from '$lib/server/security/rate-limit';

function applySecurityHeaders(response: Response): Response {
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	return response;
}

export const handle: Handle = async ({ event, resolve }) => {
	// Defense-in-depth: block all public sign-up endpoints at the edge
	if (event.url.pathname.startsWith('/api/auth/sign-up')) {
		return applySecurityHeaders(
			new Response(JSON.stringify({ error: 'Pendaftaran publik tidak tersedia.' }), {
				status: 403,
				headers: { 'content-type': 'application/json' }
			})
		);
	}

	let fallbackIp = '127.0.0.1';
	try {
		fallbackIp = event.getClientAddress();
	} catch {
		// During prerendering or certain adapters getClientAddress may throw
	}
	event.locals.clientIp = extractClientIp(event.request, fallbackIp);
	event.locals.user = null;
	event.locals.session = null;

	const auth = await createAuth(event.platform, event.url.origin);

	if (!building) {
		try {
			const sessionResult = await auth.api.getSession({
				headers: event.request.headers
			});

			if (sessionResult?.user && sessionResult?.session) {
				const env = getRuntimeEnv(event.platform);
				const db = getDb({
					DATABASE_URL: env.DATABASE_URL,
					DATABASE_AUTH_TOKEN: env.DATABASE_AUTH_TOKEN
				});

				const [dbUser] = await db
					.select()
					.from(user)
					.where(eq(user.id, sessionResult.user.id))
					.limit(1);

				if (dbUser) {
					event.locals.user = {
						id: dbUser.id,
						email: dbUser.email,
						name: dbUser.name,
						displayName: dbUser.displayName || dbUser.name,
						whatsappNumber: dbUser.whatsappNumber,
						instagramHandle: dbUser.instagramHandle,
						notifyPush: dbUser.notifyPush,
						notifyEmail: dbUser.notifyEmail
					};
					event.locals.session = {
						id: sessionResult.session.id,
						userId: sessionResult.session.userId,
						expiresAt: new Date(sessionResult.session.expiresAt)
					};
				}
			}
		} catch {
			// Invalid or expired session cookie; treat as unauthenticated
		}
	}

	const response = await svelteKitHandler({ event, resolve, auth, building });
	return applySecurityHeaders(response);
};
