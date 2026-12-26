import { isWebPushConfigured, type RuntimeEnv } from '../env';

export interface PushPayload {
	title: string;
	body: string;
	url: string;
}

export interface PushTarget {
	id: string;
	endpoint: string;
	p256dh: string;
	auth: string;
}

export interface WebPushDispatchResult {
	configured: boolean;
	attempted: number;
	sent: number;
	expiredSubscriptionIds: string[];
	reason?: string;
}

function base64UrlToBytes(str: string): Uint8Array {
	const padded = str + '='.repeat((4 - (str.length % 4)) % 4);
	const base64 = padded.replace(/-/g, '+').replace(/_/g, '/');
	const raw = atob(base64);
	const bytes = new Uint8Array(raw.length);
	for (let i = 0; i < raw.length; i++) {
		bytes[i] = raw.charCodeAt(i);
	}
	return bytes;
}

function bytesToBase64Url(bytes: Uint8Array): string {
	let binary = '';
	for (let i = 0; i < bytes.length; i++) {
		binary += String.fromCharCode(bytes[i]);
	}
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
	const total = arrays.reduce((sum, a) => sum + a.length, 0);
	const out = new Uint8Array(total);
	let offset = 0;
	for (const arr of arrays) {
		out.set(arr, offset);
		offset += arr.length;
	}
	return out;
}

function normalizeBase64Url(value: string): string {
	return value.trim().replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function createVapidJwt(
	audience: string,
	subject: string,
	publicKeyB64: string,
	privateKeyB64: string
): Promise<string> {
	const cleanPub = normalizeBase64Url(publicKeyB64);
	const cleanPriv = normalizeBase64Url(privateKeyB64);
	const pubBytes = base64UrlToBytes(cleanPub);
	if (pubBytes.length !== 65 || pubBytes[0] !== 4) {
		throw new Error('VAPID_PUBLIC_KEY tidak valid (harus uncompressed P-256).');
	}
	const x = bytesToBase64Url(pubBytes.slice(1, 33));
	const y = bytesToBase64Url(pubBytes.slice(33, 65));

	const privateKey = await crypto.subtle.importKey(
		'jwk',
		{ kty: 'EC', crv: 'P-256', x, y, d: cleanPriv },
		{ name: 'ECDSA', namedCurve: 'P-256' },
		false,
		['sign']
	);

	const header = bytesToBase64Url(
		new TextEncoder().encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))
	);
	const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;
	const claims = bytesToBase64Url(
		new TextEncoder().encode(JSON.stringify({ aud: audience, exp, sub: subject }))
	);
	const signingInput = `${header}.${claims}`;

	const sigBuf = await crypto.subtle.sign(
		{ name: 'ECDSA', hash: 'SHA-256' },
		privateKey,
		new TextEncoder().encode(signingInput)
	);

	return `${signingInput}.${bytesToBase64Url(new Uint8Array(sigBuf))}`;
}

async function hkdf(
	salt: Uint8Array,
	ikm: Uint8Array,
	info: Uint8Array,
	length: number
): Promise<Uint8Array> {
	const saltKey = await crypto.subtle.importKey(
		'raw',
		new Uint8Array(salt),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	const prk = new Uint8Array(await crypto.subtle.sign('HMAC', saltKey, new Uint8Array(ikm)));
	const prkKey = await crypto.subtle.importKey(
		'raw',
		prk,
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	const t1 = new Uint8Array(
		await crypto.subtle.sign('HMAC', prkKey, new Uint8Array(concatBytes(info, new Uint8Array([1]))))
	);
	return t1.slice(0, length);
}

/**
 * Encrypts Web Push message payload per RFC 8291 (aes128gcm) using Web Crypto API.
 */
async function encryptPushPayload(
	plaintext: string,
	subscriberPubB64: string,
	authSecretB64: string
): Promise<Uint8Array> {
	const subscriberPubRaw = base64UrlToBytes(subscriberPubB64);
	const authSecret = base64UrlToBytes(authSecretB64);

	const subscriberKey = await crypto.subtle.importKey(
		'raw',
		new Uint8Array(subscriberPubRaw),
		{ name: 'ECDH', namedCurve: 'P-256' },
		false,
		[]
	);

	const localKeyPair = await crypto.subtle.generateKey(
		{ name: 'ECDH', namedCurve: 'P-256' },
		true,
		['deriveBits']
	);

	const sharedSecret = new Uint8Array(
		await crypto.subtle.deriveBits(
			{ name: 'ECDH', public: subscriberKey },
			localKeyPair.privateKey,
			256
		)
	);

	const localPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', localKeyPair.publicKey));
	const salt = new Uint8Array(16);
	crypto.getRandomValues(salt);

	const keyInfo = concatBytes(
		new TextEncoder().encode('WebPush: info\0'),
		subscriberPubRaw,
		localPubRaw
	);
	const ikm = await hkdf(authSecret, sharedSecret, keyInfo, 32);

	const cekInfo = new TextEncoder().encode('Content-Encoding: aes128gcm\0');
	const nonceInfo = new TextEncoder().encode('Content-Encoding: nonce\0');
	const cek = await hkdf(salt, ikm, cekInfo, 16);
	const nonce = await hkdf(salt, ikm, nonceInfo, 12);

	const aesKey = await crypto.subtle.importKey('raw', new Uint8Array(cek), { name: 'AES-GCM' }, false, ['encrypt']);
	const paddedPlaintext = concatBytes(new TextEncoder().encode(plaintext), new Uint8Array([2]));

	const ciphertext = new Uint8Array(
		await crypto.subtle.encrypt({ name: 'AES-GCM', iv: new Uint8Array(nonce) }, aesKey, new Uint8Array(paddedPlaintext))
	);

	// RFC 8188 header: salt(16) || rs(4, big-endian 4096) || idlen(1, 65) || keyid(65)
	const rs = new Uint8Array([0, 0, 16, 0]);
	const idlen = new Uint8Array([localPubRaw.length]);
	return concatBytes(salt, rs, idlen, localPubRaw, ciphertext);
}

/**
 * Sends Web Push notifications via VAPID only when credentials are configured.
 * Never pretends delivery succeeded when credentials are absent.
 */
export async function sendWebPushNotifications(
	targets: PushTarget[],
	payload: PushPayload,
	env: RuntimeEnv
): Promise<WebPushDispatchResult> {
	if (!isWebPushConfigured(env)) {
		return {
			configured: false,
			attempted: 0,
			sent: 0,
			expiredSubscriptionIds: [],
			reason: 'VAPID belum dikonfigurasi pada environment variable.'
		};
	}

	if (targets.length === 0) {
		return {
			configured: true,
			attempted: 0,
			sent: 0,
			expiredSubscriptionIds: [],
			reason: 'Belum ada perangkat terdaftar untuk notifikasi push.'
		};
	}

	let sent = 0;
	const expiredSubscriptionIds: string[] = [];
	const bodyJson = JSON.stringify(payload);
	const cleanPub = normalizeBase64Url(env.VAPID_PUBLIC_KEY!);

	for (const target of targets) {
		try {
			const audience = new URL(target.endpoint).origin;
			const jwt = await createVapidJwt(
				audience,
				env.VAPID_SUBJECT!,
				cleanPub,
				env.VAPID_PRIVATE_KEY!
			);
			const encrypted = await encryptPushPayload(bodyJson, target.p256dh, target.auth);

			const res = await fetch(target.endpoint, {
				method: 'POST',
				headers: {
					TTL: '86400',
					'Content-Type': 'application/octet-stream',
					'Content-Encoding': 'aes128gcm',
					Authorization: `vapid t=${jwt}, k=${cleanPub}`
				},
				body: new Blob([new Uint8Array(encrypted)])
			});

			if (res.status === 201 || res.status === 200 || res.status === 202) {
				sent += 1;
			} else if (res.status === 404 || res.status === 410) {
				expiredSubscriptionIds.push(target.id);
				console.error('[arvo:push] subscription kedaluwarsa', { status: res.status });
			} else {
				console.error('[arvo:push] gagal kirim push', { status: res.status });
			}
		} catch (err) {
			console.error('[arvo:push] error kirim push', {
				stage: 'push_dispatch_error',
				name: err instanceof Error ? err.name : 'UnknownError'
			});
		}
	}

	return {
		configured: true,
		attempted: targets.length,
		sent,
		expiredSubscriptionIds
	};
}
