import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	getRuntimeEnv,
	isLocalFilesystemAllowed,
	isResendConfigured,
	isSupabaseStorageConfigured,
	isWebPushConfigured,
	type RuntimeEnv
} from '../../src/lib/server/env';
import {
	deleteUploadedPhotoByUrl,
	isAllowedPhotoUrl,
	PHOTO_STORAGE_UNAVAILABLE_MESSAGE,
	PHOTO_UPLOAD_FAILED_MESSAGE,
	PhotoUploadError,
	readUploadedPhoto,
	saveUploadedPhoto,
	toSafeUploadError
} from '../../src/lib/server/storage/media';
import { sendWebPushNotifications } from '../../src/lib/server/notifications/web-push';
import { sendBackupEmail } from '../../src/lib/server/notifications/email';
import { applyAuthCookies, createAuth } from '../../src/lib/server/auth';
import type { Cookies } from '@sveltejs/kit';

function createValidPngFile(name = 'foto.png'): File {
	const bytes = new Uint8Array([
		0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52
	]);
	return new File([bytes], name, { type: 'image/png' });
}

function makeProdEnv(overrides: Partial<RuntimeEnv> = {}): RuntimeEnv {
	return {
		DATABASE_URL: 'libsql://arvo-y4zh.aws-ap-southeast-1.turso.io',
		DATABASE_AUTH_TOKEN: 'dummy-turso-token',
		BETTER_AUTH_SECRET: '0123456789abcdef0123456789abcdef',
		BETTER_AUTH_URL: 'https://arvo.ilyaswilian.web.id',
		PUBLIC_APP_NAME: 'arvo',
		PUBLIC_APP_DOMAIN: 'arvo.ilyaswilian.web.id',
		PUBLIC_APP_ORIGIN: 'https://arvo.ilyaswilian.web.id',
		SUPABASE_URL: 'https://uybfhmgwmkkmlfxcegbf.supabase.co',
		SUPABASE_STORAGE_BUCKET: 'arvo-photos',
		VAPID_SUBJECT: 'mailto:halo@ilyaswilian.web.id',
		RESEND_FROM_EMAIL: 'arvo <notifikasi@arvo.ilyaswilian.web.id>',
		...overrides
	};
}

describe('photo storage guards, Supabase upload, notifications, and Workers-safe auth', () => {
	const originalFetch = globalThis.fetch;

	afterEach(() => {
		globalThis.fetch = originalFetch;
		vi.restoreAllMocks();
	});

	it('blocks filesystem fallback in production when Supabase key is missing and returns friendly Indonesian error', async () => {
		const prodEnvNoKey = makeProdEnv({ SUPABASE_SERVICE_ROLE_KEY: undefined });
		expect(isSupabaseStorageConfigured(prodEnvNoKey)).toBe(false);
		expect(isLocalFilesystemAllowed(prodEnvNoKey)).toBe(false);

		const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const fetchSpy = vi.fn();
		globalThis.fetch = fetchSpy as unknown as typeof fetch;

		const pngFile = createValidPngFile();
		let caught: unknown;
		try {
			await saveUploadedPhoto(pngFile, prodEnvNoKey);
		} catch (err) {
			caught = err;
		}

		expect(caught).toBeInstanceOf(PhotoUploadError);
		const safe = toSafeUploadError(caught);
		expect(safe.status).toBe(503);
		expect(safe.message).toBe(PHOTO_STORAGE_UNAVAILABLE_MESSAGE);
		expect(safe.message).not.toContain('[unenv]');
		expect(safe.message).not.toContain('fs.mkdir');
		expect(fetchSpy).not.toHaveBeenCalled();

		// readUploadedPhoto & deleteUploadedPhotoByUrl must also avoid node:fs in production
		const readResult = await readUploadedPhoto(
			'12345678-1234-1234-1234-1234567890ab.png',
			prodEnvNoKey
		);
		expect(readResult).toBeNull();
		await expect(
			deleteUploadedPhotoByUrl('/api/media/12345678-1234-1234-1234-1234567890ab.png', prodEnvNoKey)
		).resolves.toBeUndefined();

		// Raw runtime errors like [unenv] never leak through toSafeUploadError
		const masked = toSafeUploadError(new Error('[unenv] fs.mkdir is not implemented yet!'));
		expect(masked.status).toBe(500);
		expect(masked.message).toBe(PHOTO_UPLOAD_FAILED_MESSAGE);
		expect(masked.message).not.toContain('[unenv]');
		consoleSpy.mockRestore();
	});

	it('uploads to Supabase Storage REST API with magic-byte Content-Type and validates returned public URL', async () => {
		const serviceKey = 'test-service-role-key-never-logged';
		const env = makeProdEnv({ SUPABASE_SERVICE_ROLE_KEY: serviceKey });
		expect(isSupabaseStorageConfigured(env)).toBe(true);

		const calls: Array<{ url: string; init?: RequestInit }> = [];
		globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
			calls.push({ url: String(input), init });
			return new Response(JSON.stringify({ Key: 'arvo-photos/ok.png' }), { status: 200 });
		}) as unknown as typeof fetch;

		// File claims empty MIME type; server must detect image/png from magic bytes
		const bytes = new Uint8Array([
			0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d
		]);
		const file = new File([bytes], 'barang.png', { type: '' });

		const saved = await saveUploadedPhoto(file, env);
		expect(calls).toHaveLength(1);
		expect(calls[0].url).toBe(
			`https://uybfhmgwmkkmlfxcegbf.supabase.co/storage/v1/object/arvo-photos/${saved.key}`
		);
		expect(calls[0].init?.method).toBe('POST');

		const headers = calls[0].init?.headers as Record<string, string>;
		expect(headers.Authorization).toBe(`Bearer ${serviceKey}`);
		expect(headers.apikey).toBe(serviceKey);
		expect(headers['Content-Type']).toBe('image/png');
		expect(headers['x-upsert']).toBe('true');

		expect(saved.url).toBe(
			`https://uybfhmgwmkkmlfxcegbf.supabase.co/storage/v1/object/public/arvo-photos/${saved.key}`
		);

		// Allowlist accepts this Supabase public URL, seed paths, and valid local media URLs
		expect(isAllowedPhotoUrl(saved.url, env)).toBe(true);
		expect(isAllowedPhotoUrl('/seed/dompet-kulit.jpg', env)).toBe(true);
		expect(isAllowedPhotoUrl(`/api/media/${saved.key}`, env)).toBe(true);
		// Rejects arbitrary external URLs and path traversal
		expect(isAllowedPhotoUrl('https://evil.example/photo.jpg', env)).toBe(false);
		expect(isAllowedPhotoUrl('/seed/../secret.jpg', env)).toBe(false);
		expect(
			isAllowedPhotoUrl(
				'https://uybfhmgwmkkmlfxcegbf.supabase.co/storage/v1/object/public/arvo-photos/not-a-uuid.jpg',
				env
			)
		).toBe(false);

		// Upstream HTTP failure logs only status without leaking secret and throws friendly error
		const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		globalThis.fetch = vi.fn(async () => new Response('Forbidden', { status: 403 })) as unknown as typeof fetch;

		await expect(saveUploadedPhoto(createValidPngFile(), env)).rejects.toMatchObject({
			status: 502,
			userMessage: PHOTO_UPLOAD_FAILED_MESSAGE
		});
		const loggedArgs = JSON.stringify(consoleSpy.mock.calls);
		expect(loggedArgs).toContain('supabase_http_error');
		expect(loggedArgs).toContain('403');
		expect(loggedArgs).not.toContain(serviceKey);
		consoleSpy.mockRestore();
	});

	it('reflects notification readiness accurately from runtime env and dispatches mocked Web Push & Resend', async () => {
		const unconfigured = makeProdEnv();
		expect(isWebPushConfigured(unconfigured)).toBe(false);
		expect(isResendConfigured(unconfigured)).toBe(false);

		// Generate real P-256 ECDSA key pair in VAPID format (65-byte uncompressed public + 32-byte JWK d)
		const vapidPair = await crypto.subtle.generateKey(
			{ name: 'ECDSA', namedCurve: 'P-256' },
			true,
			['sign', 'verify']
		);
		const pubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', vapidPair.publicKey));
		const privJwk = await crypto.subtle.exportKey('jwk', vapidPair.privateKey);
		const toB64Url = (b: Uint8Array) =>
			Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
		const vapidPublicKey = toB64Url(pubRaw);
		const vapidPrivateKey = privJwk.d!;

		// Generate subscriber ECDH key + 16-byte auth secret
		const subPair = await crypto.subtle.generateKey(
			{ name: 'ECDH', namedCurve: 'P-256' },
			true,
			['deriveBits']
		);
		const subPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', subPair.publicKey));
		const subAuth = new Uint8Array(16);
		crypto.getRandomValues(subAuth);

		const configured = makeProdEnv({
			VAPID_PUBLIC_KEY: vapidPublicKey,
			VAPID_PRIVATE_KEY: vapidPrivateKey,
			RESEND_API_KEY: 're_test_mock_key'
		});
		expect(isWebPushConfigured(configured)).toBe(true);
		expect(isResendConfigured(configured)).toBe(true);

		// Trims accidental whitespace/newlines from Cloudflare Secrets
		const trimmed = getRuntimeEnv({
			env: {
				DATABASE_URL: 'libsql://arvo-y4zh.aws-ap-southeast-1.turso.io ',
				RESEND_API_KEY: '  re_test_trimmed \n'
			}
		});
		expect(trimmed.DATABASE_URL).toBe('libsql://arvo-y4zh.aws-ap-southeast-1.turso.io');
		expect(trimmed.RESEND_API_KEY).toBe('re_test_trimmed');

		// Mock push service 201 Created
		globalThis.fetch = vi.fn(async () => new Response('', { status: 201 })) as unknown as typeof fetch;
		const pushOutcome = await sendWebPushNotifications(
			[
				{
					id: 'sub-1',
					endpoint: 'https://push.example.test/send/abc',
					p256dh: toB64Url(subPubRaw),
					auth: toB64Url(subAuth)
				}
			],
			{ title: 'Info baru: Dompet', body: 'Ditemukan di lobi', url: '/dashboard/laporan' },
			configured
		);
		expect(pushOutcome.configured).toBe(true);
		expect(pushOutcome.attempted).toBe(1);
		expect(pushOutcome.sent).toBe(1);

		// Mock Resend API 200 OK
		const resendCalls: Array<{ url: string; init?: RequestInit }> = [];
		globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
			resendCalls.push({ url: String(input), init });
			return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
		}) as unknown as typeof fetch;

		const emailOutcome = await sendBackupEmail(
			{
				to: 'owner@example.test',
				ownerName: 'Ilyas',
				itemName: 'Dompet',
				itemCode: 'ARV-7K2M',
				finderName: 'Raka',
				locationFound: 'Lobi',
				message: 'Titip di satpam',
				dashboardUrl: 'https://arvo.ilyaswilian.web.id/dashboard/laporan'
			},
			configured
		);
		expect(emailOutcome.configured).toBe(true);
		expect(emailOutcome.sent).toBe(true);
		expect(resendCalls[0].url).toBe('https://api.resend.com/emails');
	});

	it('keeps Better Auth instrumentation disabled and applies session cookies directly without AsyncLocalStorage', async () => {
		const auth = await createAuth(
			{
				env: {
					DATABASE_URL: ':memory:',
					BETTER_AUTH_SECRET: '0123456789abcdef0123456789abcdef',
					BETTER_AUTH_URL: 'https://arvo.ilyaswilian.web.id',
					PUBLIC_APP_NAME: 'arvo',
					PUBLIC_APP_DOMAIN: 'arvo.ilyaswilian.web.id'
				}
			},
			'https://arvo.ilyaswilian.web.id'
		);

		expect(auth.options.experimental?.instrumentation?.enabled).toBe(false);
		expect((auth.options as { plugins?: unknown[] }).plugins ?? []).toHaveLength(0);
		expect(auth.options.emailAndPassword?.disableSignUp).toBe(true);

		const setCalls: Array<{ name: string; value: string; opts: Record<string, unknown> }> = [];
		const fakeCookies = {
			set(name: string, value: string, opts: Record<string, unknown>) {
				setCalls.push({ name, value, opts });
			}
		} as unknown as Cookies;

		const headers = new Headers();
		headers.append(
			'set-cookie',
			'__Secure-arvo.session_token=tok123; Path=/; HttpOnly; Secure; SameSite=Lax'
		);
		applyAuthCookies(fakeCookies, headers);

		expect(setCalls).toHaveLength(1);
		expect(setCalls[0].name).toBe('__Secure-arvo.session_token');
		expect(setCalls[0].value).toBe('tok123');
		expect(setCalls[0].opts.httpOnly).toBe(true);
		expect(setCalls[0].opts.path).toBe('/');
	});
});
