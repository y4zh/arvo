import { fail, redirect } from '@sveltejs/kit';
import { applyAuthCookies, createAuth } from '$lib/server/auth';
import { formatZodErrors, getServerContext } from '$lib/server/http';
import { checkRateLimit, RATE_LIMIT_POLICIES } from '$lib/server/security/rate-limit';
import { loginSchema } from '$lib/utils/validation';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	if (event.locals.user) {
		throw redirect(303, '/dashboard');
	}
	const { env } = getServerContext(event);
	return {
		appName: env.PUBLIC_APP_NAME
	};
};

export const actions: Actions = {
	default: async (event) => {
		const { db } = getServerContext(event);
		const rl = await checkRateLimit(db, event.locals.clientIp, RATE_LIMIT_POLICIES.ownerLogin);

		const formData = await event.request.formData();
		const email = String(formData.get('email') ?? '').trim();
		const password = String(formData.get('password') ?? '');

		if (!rl.allowed) {
			return fail(429, {
				error: 'Terlalu banyak percobaan masuk. Tunggu beberapa menit lalu coba lagi.',
				fieldErrors: {} as Record<string, string>,
				email
			});
		}

		const parsed = loginSchema.safeParse({ email, password });
		if (!parsed.success) {
			const formatted = formatZodErrors(parsed.error);
			return fail(400, {
				error: formatted.error,
				fieldErrors: formatted.fieldErrors,
				email
			});
		}

		const auth = await createAuth(event.platform, event.url.origin);

		try {
			const result = await auth.api.signInEmail({
				body: {
					email: parsed.data.email,
					password: parsed.data.password
				},
				headers: event.request.headers,
				returnHeaders: true
			});
			applyAuthCookies(event.cookies, result.headers);
		} catch (error) {
			const err = error as {
				name?: string;
				message?: string;
				status?: number;
				statusCode?: number;
				body?: { code?: string; message?: string };
				code?: string;
			};
			console.error(
				'login gagal',
				err.name,
				err.message,
				err.status,
				err.statusCode,
				err.code,
				err.body?.code,
				err.body?.message
			);
			return fail(401, {
				error: 'Email atau kata sandi tidak sesuai.',
				fieldErrors: {} as Record<string, string>,
				email
			});
		}

		throw redirect(303, '/dashboard');
	}
};
