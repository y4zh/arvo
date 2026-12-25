import { isSupabaseStorageConfigured, type RuntimeEnv } from '../env';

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

// Penyimpanan produksi: Supabase Storage lewat REST API.
// Service role key hanya dipakai di server, tidak pernah dikirim ke browser.

function supabaseBase(env: RuntimeEnv): string {
	return env.SUPABASE_URL!.replace(/\/$/, '');
}

function supabaseBucket(env: RuntimeEnv): string {
	return env.SUPABASE_STORAGE_BUCKET || 'arvo-photos';
}

function supabaseHeaders(env: RuntimeEnv): Record<string, string> {
	const key = env.SUPABASE_SERVICE_ROLE_KEY!;
	return { Authorization: `Bearer ${key}`, apikey: key };
}

export function supabasePublicPhotoUrl(env: RuntimeEnv, key: string): string {
	return `${supabaseBase(env)}/storage/v1/object/public/${supabaseBucket(env)}/${key}`;
}

export async function saveUploadedPhoto(
	file: File,
	env: RuntimeEnv,
	platform?: App.Platform
): Promise<{ key: string; url: string }> {
	void platform;
	const validated = await validatePhotoFile(file);
	const key = `${crypto.randomUUID()}.${validated.ext}`;

	if (isSupabaseStorageConfigured(env)) {
		const response = await fetch(
			`${supabaseBase(env)}/storage/v1/object/${supabaseBucket(env)}/${key}`,
			{
				method: 'POST',
				headers: {
					...supabaseHeaders(env),
					'Content-Type': validated.mime,
					'x-upsert': 'true'
				},
				body: new Blob([new Uint8Array(validated.bytes)], { type: validated.mime })
			}
		);
		if (!response.ok) {
			throw new Error('Gagal menyimpan foto ke Supabase Storage.');
		}
		return { key, url: supabasePublicPhotoUrl(env, key) };
	}

	// Fallback dev lokal: folder data/uploads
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
	void platform;
	if (!isValidMediaKey(key)) return null;

	const ext = key.split('.').pop() || 'jpg';
	const fallbackMime =
		ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

	if (isSupabaseStorageConfigured(env)) {
		const response = await fetch(
			`${supabaseBase(env)}/storage/v1/object/${supabaseBucket(env)}/${key}`,
			{ method: 'GET', headers: supabaseHeaders(env) }
		);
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

function photoKeyFromUrl(photoUrl: string, env: RuntimeEnv): string | null {
	if (photoUrl.startsWith('/api/media/')) {
		return photoUrl.slice('/api/media/'.length);
	}
	if (isSupabaseStorageConfigured(env)) {
		const prefix = `${supabaseBase(env)}/storage/v1/object/public/${supabaseBucket(env)}/`;
		if (photoUrl.startsWith(prefix)) return photoUrl.slice(prefix.length);
	}
	return null;
}

export async function deleteUploadedPhotoByUrl(
	photoUrl: string | null | undefined,
	env: RuntimeEnv,
	platform?: App.Platform
): Promise<void> {
	void platform;
	if (!photoUrl) return;
	const key = photoKeyFromUrl(photoUrl, env);
	if (!key || !isValidMediaKey(key)) return;

	try {
		if (isSupabaseStorageConfigured(env) && !photoUrl.startsWith('/api/media/')) {
			await fetch(`${supabaseBase(env)}/storage/v1/object/${supabaseBucket(env)}/${key}`, {
				method: 'DELETE',
				headers: supabaseHeaders(env)
			});
			return;
		}
		const fs = await import('node:fs/promises');
		const path = await import('node:path');
		const filePath = path.resolve(process.cwd(), 'data', 'uploads', key);
		await fs.unlink(filePath);
	} catch {
		// File yang sudah hilang tidak perlu menggagalkan proses hapus barang.
	}
}
