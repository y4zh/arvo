import type { Cookies } from '@sveltejs/kit';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { parseSetCookieHeader, toCookieOptions } from 'better-auth/cookies';
import { getDb } from './db';
import * as schema from './db/schema';
import { getRuntimeEnv, isLocalFilesystemAllowed, type RuntimeEnv } from './env';

let localDevSecretCache: string | null = null;

async function resolveAuthSecret(env: RuntimeEnv): Promise<string> {
	if (env.BETTER_AUTH_SECRET && env.BETTER_AUTH_SECRET.length >= 16) {
		return env.BETTER_AUTH_SECRET;
	}

	// Only allow auto-generated local dev secret in explicit local dev outside Workers
	if (!isLocalFilesystemAllowed(env)) {
		throw new Error('BETTER_AUTH_SECRET wajib diatur pada environment variable produksi.');
	}

	if (localDevSecretCache) return localDevSecretCache;

	try {
		const fs = await import('node:fs/promises');
		const path = await import('node:path');
		const secretPath = path.resolve(process.cwd(), 'data', '.dev-auth-secret');

		try {
			const existing = (await fs.readFile(secretPath, 'utf8')).trim();
			if (existing.length >= 32) {
				localDevSecretCache = existing;
				return existing;
			}
		} catch {
			// File does not exist yet
		}

		const bytes = new Uint8Array(32);
		crypto.getRandomValues(bytes);
		const generated = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
		await fs.mkdir(path.dirname(secretPath), { recursive: true });
		await fs.writeFile(secretPath, generated, { mode: 0o600 });
		localDevSecretCache = generated;
		return generated;
	} catch {
		const bytes = new Uint8Array(32);
		crypto.getRandomValues(bytes);
		localDevSecretCache = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
		return localDevSecretCache;
	}
}

export async function createAuth(platform?: App.Platform, requestOrigin?: string) {
	const env = getRuntimeEnv(platform);
	const db = getDb({
		DATABASE_URL: env.DATABASE_URL,
		DATABASE_AUTH_TOKEN: env.DATABASE_AUTH_TOKEN
	});
	const secret = await resolveAuthSecret(env);
	const isLocalOrigin = (url?: string) =>
		Boolean(url && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url));
	const baseURL =
		isLocalOrigin(requestOrigin) && (!env.BETTER_AUTH_URL || isLocalOrigin(env.BETTER_AUTH_URL))
			? requestOrigin!
			: env.BETTER_AUTH_URL || requestOrigin || `https://${env.PUBLIC_APP_DOMAIN}`;

	const trustedOrigins = Array.from(
		new Set(
			[
				baseURL,
				requestOrigin,
				`https://${env.PUBLIC_APP_DOMAIN}`,
				'http://localhost:5173',
				'http://127.0.0.1:5173',
				'http://localhost:4173',
				'http://127.0.0.1:4173'
			].filter((v): v is string => Boolean(v))
		)
	);

	return betterAuth({
		appName: env.PUBLIC_APP_NAME,
		baseURL,
		secret,
		trustedOrigins,
		// @opentelemetry/api tidak utuh di Cloudflare Workers, trace-nya undefined
		// dan signInEmail gagal TypeError getTracer. Matikan instrumentasi.
		experimental: {
			instrumentation: { enabled: false }
		},
		database: drizzleAdapter(db, {
			provider: 'sqlite',
			schema: {
				user: schema.user,
				session: schema.session,
				account: schema.account,
				verification: schema.verification
			}
		}),
		emailAndPassword: {
			enabled: true,
			disableSignUp: true,
			minPasswordLength: 8
		},
		session: {
			expiresIn: 60 * 60 * 24 * 14, // 14 hari
			updateAge: 60 * 60 * 24,
			cookieCache: {
				enabled: true,
				maxAge: 60 * 5
			}
		},
		advanced: {
			cookiePrefix: 'arvo',
			defaultCookieAttributes: {
				httpOnly: true,
				sameSite: 'lax',
				secure: baseURL.startsWith('https://')
			}
		},
		user: {
			additionalFields: {
				displayName: {
					type: 'string',
					required: false,
					defaultValue: ''
				},
				whatsappNumber: {
					type: 'string',
					required: false
				},
				instagramHandle: {
					type: 'string',
					required: false
				},
				notifyPush: {
					type: 'boolean',
					required: false,
					defaultValue: true
				},
				notifyEmail: {
					type: 'boolean',
					required: false,
					defaultValue: true
				}
			}
		}
	});
}

/**
 * Applies Set-Cookie headers returned by Better Auth directly to SvelteKit's event.cookies
 * without relying on AsyncLocalStorage / getRequestEvent() (safe on Cloudflare Pages).
 */
export function applyAuthCookies(cookies: Cookies, headers: Headers): void {
	const rawList: string[] =
		typeof headers.getSetCookie === 'function'
			? headers.getSetCookie()
			: (() => {
					const single = headers.get('set-cookie');
					return single ? [single] : [];
				})();

	for (const headerValue of rawList) {
		const parsed = parseSetCookieHeader(headerValue);
		for (const [name, attributes] of parsed) {
			const opts = toCookieOptions(attributes);
			cookies.set(name, attributes.value, {
				...opts,
				path: attributes.path || '/'
			});
		}
	}
}

export type AppAuth = Awaited<ReturnType<typeof createAuth>>;
