import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';

export interface RuntimeEnv {
	DATABASE_URL: string;
	DATABASE_AUTH_TOKEN?: string;
	BETTER_AUTH_SECRET?: string;
	BETTER_AUTH_URL?: string;
	PUBLIC_APP_NAME: string;
	PUBLIC_APP_DOMAIN: string;
	PUBLIC_APP_ORIGIN?: string;
	SUPABASE_URL?: string;
	SUPABASE_SERVICE_ROLE_KEY?: string;
	SUPABASE_STORAGE_BUCKET?: string;
	VAPID_PUBLIC_KEY?: string;
	VAPID_PRIVATE_KEY?: string;
	VAPID_SUBJECT?: string;
	RESEND_API_KEY?: string;
	RESEND_FROM_EMAIL?: string;
}

export function getRuntimeEnv(platform?: App.Platform): RuntimeEnv {
	const p = platform?.env;
	const proc = typeof process !== 'undefined' ? process.env : {};

	const preferProc = proc.ARVO_USE_LOCAL_ENV === '1';

	const pick = (key: keyof RuntimeEnv): string | undefined => {
		if (preferProc) {
			const fromProcFirst = proc[key]?.trim();
			if (fromProcFirst) return fromProcFirst;
		}
		const fromPlatform = p?.[key as keyof NonNullable<App.Platform['env']>];
		if (typeof fromPlatform === 'string' && fromPlatform.trim().length > 0) {
			return fromPlatform.trim();
		}
		const fromPrivate = privateEnv[key]?.trim();
		if (fromPrivate) return fromPrivate;
		const fromPublic = (publicEnv as Record<string, string | undefined>)[key]?.trim();
		if (fromPublic) return fromPublic;
		const fromProc = proc[key]?.trim();
		if (fromProc) return fromProc;
		return undefined;
	};

	const databaseUrl =
		pick('DATABASE_URL') ||
		p?.TURSO_DATABASE_URL?.trim() ||
		privateEnv.TURSO_DATABASE_URL?.trim() ||
		proc.TURSO_DATABASE_URL?.trim() ||
		'file:local.db';

	const databaseAuthToken =
		pick('DATABASE_AUTH_TOKEN') ||
		p?.TURSO_AUTH_TOKEN?.trim() ||
		privateEnv.TURSO_AUTH_TOKEN?.trim() ||
		proc.TURSO_AUTH_TOKEN?.trim();

	return {
		DATABASE_URL: databaseUrl,
		DATABASE_AUTH_TOKEN: databaseAuthToken,
		BETTER_AUTH_SECRET: pick('BETTER_AUTH_SECRET'),
		BETTER_AUTH_URL: pick('BETTER_AUTH_URL'),
		PUBLIC_APP_NAME: pick('PUBLIC_APP_NAME') || 'arvo',
		PUBLIC_APP_DOMAIN: pick('PUBLIC_APP_DOMAIN') || 'arvo.ilyaswilian.web.id',
		PUBLIC_APP_ORIGIN: pick('PUBLIC_APP_ORIGIN'),
		SUPABASE_URL: pick('SUPABASE_URL'),
		SUPABASE_SERVICE_ROLE_KEY: pick('SUPABASE_SERVICE_ROLE_KEY'),
		SUPABASE_STORAGE_BUCKET: pick('SUPABASE_STORAGE_BUCKET') || 'arvo-photos',
		VAPID_PUBLIC_KEY: pick('VAPID_PUBLIC_KEY'),
		VAPID_PRIVATE_KEY: pick('VAPID_PRIVATE_KEY'),
		VAPID_SUBJECT: pick('VAPID_SUBJECT'),
		RESEND_API_KEY: pick('RESEND_API_KEY'),
		RESEND_FROM_EMAIL: pick('RESEND_FROM_EMAIL')
	};
}

export function isCloudflareWorkersRuntime(): boolean {
	return (
		typeof navigator !== 'undefined' &&
		typeof navigator.userAgent === 'string' &&
		navigator.userAgent.includes('Cloudflare-Workers')
	);
}

/**
 * Local filesystem fallback (data/uploads, .dev-auth-secret) is ONLY allowed
 * in explicit local dev using a file: SQLite database outside Cloudflare Workers.
 */
export function isLocalFilesystemAllowed(env: RuntimeEnv): boolean {
	if (isCloudflareWorkersRuntime()) return false;
	return env.DATABASE_URL.startsWith('file:');
}

export function isWebPushConfigured(env: RuntimeEnv): boolean {
	return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT);
}

export function isResendConfigured(env: RuntimeEnv): boolean {
	return Boolean(env.RESEND_API_KEY);
}

export function isSupabaseStorageConfigured(env: RuntimeEnv): boolean {
	return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
}
