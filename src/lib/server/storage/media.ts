import {
	isLocalFilesystemAllowed,
	isSupabaseStorageConfigured,
	type RuntimeEnv
} from '../env';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

export const PHOTO_STORAGE_UNAVAILABLE_MESSAGE =
	'Foto belum bisa disimpan karena penyimpanan foto belum aktif. Coba lagi nanti atau simpan tanpa foto.';

export const PHOTO_UPLOAD_FAILED_MESSAGE =
	'Foto belum bisa disimpan saat ini. Coba lagi nanti atau simpan tanpa foto.';

const ALLOWED_TYPES = new Map<string, string>([
	['image/jpeg', 'jpg'],
	['image/png', 'png'],
	['image/webp', 'webp']
]);

const SAFE_MEDIA_KEY_REGEX = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;
const SAFE_SEED_PATH_REGEX = /^\/seed\/[a-z0-9-]+\.(jpg|png|webp)$/;

export class PhotoUploadError extends Error {
	readonly status: number;
	readonly userMessage: string;
	readonly stage: string;

	constructor(status: number, userMessage: string, stage: string) {
		super(userMessage);
		this.name = 'PhotoUploadError';
		this.status = status;
		this.userMessage = userMessage;
		this.stage = stage;
	}
}

export function toSafeUploadError(err: unknown): { status: number; message: string } {
	if (err instanceof PhotoUploadError) {
		return { status: err.status, message: err.userMessage };
	}
	console.error('[arvo:media] upload gagal', { stage: 'unexpected_error' });
	return { status: 500, message: PHOTO_UPLOAD_FAILED_MESSAGE };
}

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
		throw new PhotoUploadError(400, 'File foto kosong.', 'validation_empty');
	}
	if (file.size > MAX_PHOTO_BYTES) {
		throw new PhotoUploadError(400, 'Ukuran foto maksimal 5 MB.', 'validation_size');
	}
	if (file.type && !ALLOWED_TYPES.has(file.type)) {
		throw new PhotoUploadError(
			400,
			'Format foto harus JPG, PNG, atau WebP.',
			'validation_mime'
		);
	}

	const buffer = await file.arrayBuffer();
	const bytes = new Uint8Array(buffer);
	const detected = detectImageTypeFromBytes(bytes);

	if (!detected) {
		throw new PhotoUploadError(
			400,
			'Isi file tidak dikenali sebagai foto JPG, PNG, atau WebP yang valid.',
			'validation_magic_bytes'
		);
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

function supabasePublicPrefix(env: RuntimeEnv): string | null {
	if (!env.SUPABASE_URL) return null;
	return `${env.SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/${supabaseBucket(env)}/`;
}

/**
 * Validates that a photoUrl points only to a trusted source:
 * - built-in seed photo (/seed/...)
 * - local uploaded media (/api/media/<uuid>.<ext>)
 * - this app's Supabase Storage public bucket URL with a valid UUID media key
 */
export function isAllowedPhotoUrl(photoUrl: string, env: RuntimeEnv): boolean {
	if (SAFE_SEED_PATH_REGEX.test(photoUrl)) return true;

	if (photoUrl.startsWith('/api/media/')) {
		return isValidMediaKey(photoUrl.slice('/api/media/'.length));
	}

	const prefix = supabasePublicPrefix(env);
	if (prefix && photoUrl.startsWith(prefix)) {
		return isValidMediaKey(photoUrl.slice(prefix.length));
	}

	return false;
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
		let response: Response;
		try {
			response = await fetch(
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
		} catch {
			console.error('[arvo:media] upload gagal', { stage: 'supabase_network_error' });
			throw new PhotoUploadError(502, PHOTO_UPLOAD_FAILED_MESSAGE, 'supabase_network_error');
		}

		if (!response.ok) {
			console.error('[arvo:media] upload gagal', {
				stage: 'supabase_http_error',
				status: response.status
			});
			throw new PhotoUploadError(502, PHOTO_UPLOAD_FAILED_MESSAGE, 'supabase_http_error');
		}

		return { key, url: supabasePublicPhotoUrl(env, key) };
	}

	if (!isLocalFilesystemAllowed(env)) {
		console.error('[arvo:media] upload gagal', {
			stage: 'storage_not_configured',
			hasSupabaseUrl: Boolean(env.SUPABASE_URL),
			hasSupabaseServiceRoleKey: Boolean(env.SUPABASE_SERVICE_ROLE_KEY)
		});
		throw new PhotoUploadError(503, PHOTO_STORAGE_UNAVAILABLE_MESSAGE, 'storage_not_configured');
	}

	// Fallback dev lokal eksplisit (hanya DATABASE_URL=file:... di luar Cloudflare Workers)
	try {
		const fs = await import('node:fs/promises');
		const path = await import('node:path');
		const uploadDir = path.resolve(process.cwd(), 'data', 'uploads');
		await fs.mkdir(uploadDir, { recursive: true });
		await fs.writeFile(path.join(uploadDir, key), validated.bytes);
	} catch {
		console.error('[arvo:media] upload gagal', { stage: 'local_fs_write_error' });
		throw new PhotoUploadError(500, PHOTO_UPLOAD_FAILED_MESSAGE, 'local_fs_write_error');
	}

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
		try {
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
		} catch {
			return null;
		}
	}

	if (!isLocalFilesystemAllowed(env)) {
		return null;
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
	const prefix = supabasePublicPrefix(env);
	if (prefix && photoUrl.startsWith(prefix)) {
		return photoUrl.slice(prefix.length);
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
		if (!photoUrl.startsWith('/api/media/')) {
			if (!isSupabaseStorageConfigured(env)) return;
			const response = await fetch(
				`${supabaseBase(env)}/storage/v1/object/${supabaseBucket(env)}/${key}`,
				{
					method: 'DELETE',
					headers: supabaseHeaders(env)
				}
			);
			if (!response.ok && response.status !== 404) {
				console.error('[arvo:media] hapus foto gagal', {
					stage: 'supabase_delete_http_error',
					status: response.status
				});
			}
			return;
		}

		if (!isLocalFilesystemAllowed(env)) return;

		const fs = await import('node:fs/promises');
		const path = await import('node:path');
		const filePath = path.resolve(process.cwd(), 'data', 'uploads', key);
		await fs.unlink(filePath);
	} catch {
		// File yang sudah hilang tidak perlu menggagalkan proses hapus barang.
	}
}
