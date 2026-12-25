import { json, type RequestEvent } from '@sveltejs/kit';
import type { ZodError } from 'zod';
import { getDb, type AppDb } from './db';
import { getRuntimeEnv, type RuntimeEnv } from './env';

export function getServerContext(event: Pick<RequestEvent, 'platform'>): {
	env: RuntimeEnv;
	db: AppDb;
} {
	const env = getRuntimeEnv(event.platform);
	const db = getDb({
		DATABASE_URL: env.DATABASE_URL,
		DATABASE_AUTH_TOKEN: env.DATABASE_AUTH_TOKEN
	});
	return { env, db };
}

export function requireApiUser(event: Pick<RequestEvent, 'locals'>) {
	if (!event.locals.user) {
		return {
			ok: false as const,
			response: json({ error: 'Sesi tidak valid. Silakan masuk terlebih dahulu.' }, { status: 401 })
		};
	}
	return { ok: true as const, user: event.locals.user };
}

export function formatZodErrors(error: ZodError): {
	error: string;
	fieldErrors: Record<string, string>;
} {
	const fieldErrors: Record<string, string> = {};
	for (const issue of error.issues) {
		const field = issue.path[0];
		if (typeof field === 'string' && !(field in fieldErrors)) {
			fieldErrors[field] = issue.message;
		}
	}
	const firstMessage =
		Object.values(fieldErrors)[0] ||
		error.issues[0]?.message ||
		'Data yang dikirim tidak valid. Periksa kembali isian Anda.';
	return { error: firstMessage, fieldErrors };
}
