import { env } from '$env/dynamic/public';

export const APP_NAME = env.PUBLIC_APP_NAME || 'arvo';
export const APP_DOMAIN = env.PUBLIC_APP_DOMAIN || 'arvo.ilyaswilian.web.id';
export const CODE_PREFIX = 'ARV';

/**
 * Returns the canonical public URL printed inside QR codes.
 * Always targets https://<APP_DOMAIN>/b/<code> so printed stickers remain valid across environments.
 */
export function getPublicItemUrl(code: string, originOverride?: string): string {
	const base = originOverride
		? originOverride.replace(/\/$/, '')
		: `https://${APP_DOMAIN}`;
	return `${base}/b/${encodeURIComponent(code)}`;
}
