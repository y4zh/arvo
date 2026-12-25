import { CODE_PREFIX } from '$lib/config/app';

// Unambiguous alphabet: excludes 0, O, 1, I
export const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_RANDOM_LENGTH = 4;

const CANONICAL_CODE_REGEX = new RegExp(`^${CODE_PREFIX}-[${CODE_ALPHABET}]{${CODE_RANDOM_LENGTH}}$`);
const BARE_RANDOM_REGEX = new RegExp(`^[${CODE_ALPHABET}]{${CODE_RANDOM_LENGTH}}$`);
const PREFIXED_COMPACT_REGEX = new RegExp(`^${CODE_PREFIX}([${CODE_ALPHABET}]{${CODE_RANDOM_LENGTH}})$`);

/**
 * Generates a random ARV-XXXX code using Web Crypto API (Cloudflare Workers & Node compatible).
 */
export function generateItemCode(): string {
	const bytes = new Uint8Array(CODE_RANDOM_LENGTH);
	crypto.getRandomValues(bytes);
	let suffix = '';
	for (let i = 0; i < CODE_RANDOM_LENGTH; i++) {
		suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
	}
	return `${CODE_PREFIX}-${suffix}`;
}

/**
 * Normalizes manual user input for item code lookup.
 * - Case-insensitive
 * - Ignores whitespace
 * - Hyphen is optional (e.g. "arv7k2m", "ARV 7K2M", "arv-7k2m", or bare "7k2m")
 * Returns canonical "ARV-XXXX" when format matches, or cleaned uppercase text otherwise.
 */
export function normalizeCodeInput(raw: string): string {
	const compact = raw.trim().toUpperCase().replace(/[\s-]+/g, '');
	if (!compact) return '';

	const prefixedMatch = compact.match(PREFIXED_COMPACT_REGEX);
	if (prefixedMatch) {
		return `${CODE_PREFIX}-${prefixedMatch[1]}`;
	}

	if (BARE_RANDOM_REGEX.test(compact)) {
		return `${CODE_PREFIX}-${compact}`;
	}

	// Preserve clean uppercase hyphenated format for display on not-found screens
	if (compact.startsWith(CODE_PREFIX) && compact.length > CODE_PREFIX.length) {
		return `${CODE_PREFIX}-${compact.slice(CODE_PREFIX.length)}`;
	}

	return compact;
}

export function isValidCanonicalCode(code: string): boolean {
	return CANONICAL_CODE_REGEX.test(code);
}
