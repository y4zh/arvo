import { isR2Configured, type RuntimeEnv } from '../env';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_TYPES = new Map<string, string>([
	['image/jpeg', 'jpg'],
	['image/png', 'png'],
	['image/webp', 'webp']
]);

const SAFE_MEDIA_KEY_REGEX = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;

export function isValidMediaKey(key: string): boolean {
	return SAFE_MEDIA_KEY_REGEX.test(key);
}

/**
 * Inspects actual file header magic bytes so spoofed Content-Type headers are rejected.
 */
export function detectImageTypeFromBytes(bytes: Uint8Array): { mime: string; ext: string } | null {
	if (bytes.length < 12) return null;

	// JPEG: FF D8 FF
	if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
		return { mime: 'image/jpeg', ext: 'jpg' };
	}

	// PNG: 89 50 4E 47 0D 0A 1A 0A
	if (
		bytes[0] === 0x89 &&
		bytes[1] === 0x50 &&
		bytes[2] === 0x4e &&
		bytes[3] === 0x47 &&
		bytes[4] === 0x0d &&
		bytes[5] === 0x0a &&
		bytes[6] === 0x1a &&
		bytes[7] === 0x0a
	) {
		return { mime: 'image/png', ext: 'png' };
	}

	// WebP: RIFF....WEBP
	if (
		bytes[0] === 0x52 &&
		bytes[1] === 0x49 &&
		bytes[2] === 0x46 &&
		bytes[3] === 0x46 &&
		bytes[8] === 0x57 &&
		bytes[9] === 0x45 &&
		bytes[10] === 0x42 &&
		bytes[11] === 0x50
	) {
		return { mime: 'image/webp', ext: 'webp' };
	}

	return null;
}

export interface ValidatedUpload {
	bytes: Uint8Array;
	mime: string;
	ext: string;
}

export async function validatePhotoFile(file: File): Promise<ValidatedUpload> {
	if (!file || file.size === 0) {
		throw new Error('File foto kosong.');
	}
	if (file.size > MAX_PHOTO_BYTES) {
		throw new Error('Ukuran foto maksimal 5 MB.');
	}
	if (file.type && !ALLOWED_TYPES.has(file.type)) {
		throw new Error('Format foto harus JPG, PNG, atau WebP.');
	}

	const buffer = await file.arrayBuffer();
	const bytes = new Uint8Array(buffer);
	const detected = detectImageTypeFromBytes(bytes);

	if (!detected) {
		throw new Error('Isi file tidak dikenali sebagai foto JPG, PNG, atau WebP yang valid.');
	}

	return { bytes, mime: detected.mime, ext: detected.ext };
}

// --- AWS Signature v4 helper for Cloudflare R2 S3 API (pure Web Crypto, Workers-compatible) ---

async function sha256Hex(data: Uint8Array | string): Promise<string> {
	const input = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
	const hash = await crypto.subtle.digest('SHA-256', input);
	return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacSha256(key: Uint8Array | string, data: string): Promise<Uint8Array> {
	const rawKey = typeof key === 'string' ? new TextEncoder().encode(key) : new Uint8Array(key);
	const cryptoKey = await crypto.subtle.importKey(
		'raw',
		rawKey,
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	const sig = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(data));
	return new Uint8Array(sig);
}

async function signR2Request(params: {
	method: 'PUT' | 'GET' | 'DELETE';
	env: RuntimeEnv;
	key: string;
	body?: Uint8Array;
	contentType?: string;
}): Promise<{ url: string; headers: Record<string, string> }> {
	const accountId = params.env.R2_ACCOUNT_ID!;
	const bucket = params.env.R2_BUCKET!;
	const accessKeyId = params.env.R2_ACCESS_KEY_ID!;
	const secretAccessKey = params.env.R2_SECRET_ACCESS_KEY!;

	const host = `${accountId}.r2.cloudflarestorage.com`;
	const canonicalUri = `/${bucket}/${encodeURIComponent(params.key)}`;
	const url = `https://${host}${canonicalUri}`;

	const now = new Date();
	const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
	const dateStamp = amzDate.slice(0, 8);
	const region = 'auto';
	const service = 's3';

	const payloadHash = await sha256Hex(params.body ?? new Uint8Array(0));

	const headerMap: Record<string, string> = {
		host,
		'x-amz-content-sha256': payloadHash,
		'x-amz-date': amzDate
	};
	if (params.contentType) {
		headerMap['content-type'] = params.contentType;
	}

	const sortedKeys = Object.keys(headerMap).sort();
	const canonicalHeaders = sortedKeys.map((k) => `${k}:${headerMap[k]}\n`).join('');
	const signedHeaders = sortedKeys.join(';');

	const canonicalRequest = [
		params.method,
		canonicalUri,
		'',
		canonicalHeaders,
		signedHeaders,
		payloadHash
	].join('\n');

	const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
	const stringToSign = [
		'AWS4-HMAC-SHA256',
		amzDate,
		credentialScope,
		await sha256Hex(canonicalRequest)
	].join('\n');

	const kDate = await hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
	const kRegion = await hmacSha256(kDate, region);
	const kService = await hmacSha256(kRegion, service);
	const kSigning = await hmacSha256(kService, 'aws4_request');
	const signatureBytes = await hmacSha256(kSigning, stringToSign);
	const signature = Array.from(signatureBytes, (b) => b.toString(16).padStart(2, '0')).join('');

	const headers: Record<string, string> = {
		'x-amz-content-sha256': payloadHash,
		'x-amz-date': amzDate,
		Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
	};
	if (params.contentType) {
		headers['content-type'] = params.contentType;
	}

	return { url, headers };
}

export async function saveUploadedPhoto(
	file: File,
	env: RuntimeEnv,
	platform?: App.Platform
): Promise<{ key: string; url: string }> {
	const validated = await validatePhotoFile(file);
	const key = `${crypto.randomUUID()}.${validated.ext}`;

	// 1. Native Cloudflare Pages R2 binding
	if (platform?.env?.ARVO_R2) {
		await platform.env.ARVO_R2.put(key, validated.bytes, {
			httpMetadata: { contentType: validated.mime }
		});
		const url = env.R2_PUBLIC_URL
			? `${env.R2_PUBLIC_URL.replace(/\/$/, '')}/${key}`
			: `/api/media/${key}`;
		return { key, url };
	}

	// 2. Cloudflare R2 via S3-compatible API credentials
	if (isR2Configured(env, platform)) {
		const signed = await signR2Request({
			method: 'PUT',
			env,
			key,
			body: validated.bytes,
			contentType: validated.mime
		});
		const response = await fetch(signed.url, {
			method: 'PUT',
			headers: signed.headers,
			body: new Blob([new Uint8Array(validated.bytes)], { type: validated.mime })
		});
		if (!response.ok) {
			throw new Error('Gagal menyimpan foto ke penyimpanan R2.');
		}
		const url = env.R2_PUBLIC_URL
			? `${env.R2_PUBLIC_URL.replace(/\/$/, '')}/${key}`
			: `/api/media/${key}`;
		return { key, url };
	}

	// 3. Local dev filesystem storage (data/uploads)
	const fs = await import('node:fs/promises');
	const path = await import('node:path');
	const uploadDir = path.resolve(process.cwd(), 'data', 'uploads');
	await fs.mkdir(uploadDir, { recursive: true });
	await fs.writeFile(path.join(uploadDir, key), validated.bytes);

	return { key, url: `/api/media/${key}` };
}

export async function readUploadedPhoto(
	key: string,
	env: RuntimeEnv,
	platform?: App.Platform
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
	if (!isValidMediaKey(key)) return null;

	const ext = key.split('.').pop() || 'jpg';
	const fallbackMime =
		ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

	if (platform?.env?.ARVO_R2) {
		const object = await platform.env.ARVO_R2.get(key);
		if (!object) return null;
		const buffer = await object.arrayBuffer();
		return {
			bytes: new Uint8Array(buffer),
			contentType: object.httpMetadata?.contentType || fallbackMime
		};
	}

	if (isR2Configured(env, platform)) {
		const signed = await signR2Request({ method: 'GET', env, key });
		const response = await fetch(signed.url, { method: 'GET', headers: signed.headers });
		if (!response.ok) return null;
		const buffer = await response.arrayBuffer();
		return {
			bytes: new Uint8Array(buffer),
			contentType: response.headers.get('content-type') || fallbackMime
		};
	}

	try {
		const fs = await import('node:fs/promises');
		const path = await import('node:path');
		const filePath = path.resolve(process.cwd(), 'data', 'uploads', key);
		const bytes = await fs.readFile(filePath);
		return { bytes: new Uint8Array(bytes), contentType: fallbackMime };
	} catch {
		return null;
	}
}

export async function deleteUploadedPhotoByUrl(
	photoUrl: string | null | undefined,
	env: RuntimeEnv,
	platform?: App.Platform
): Promise<void> {
	if (!photoUrl || !photoUrl.startsWith('/api/media/')) return;
	const key = photoUrl.slice('/api/media/'.length);
	if (!isValidMediaKey(key)) return;

	try {
		if (platform?.env?.ARVO_R2) {
			await platform.env.ARVO_R2.delete(key);
			return;
		}
		if (isR2Configured(env, platform)) {
			const signed = await signR2Request({ method: 'DELETE', env, key });
			await fetch(signed.url, { method: 'DELETE', headers: signed.headers });
			return;
		}
		const fs = await import('node:fs/promises');
		const path = await import('node:path');
		const filePath = path.resolve(process.cwd(), 'data', 'uploads', key);
		await fs.unlink(filePath);
	} catch {
		// Ignore missing file on cleanup
	}
}
