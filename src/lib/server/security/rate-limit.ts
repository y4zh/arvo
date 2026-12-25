import { eq, lt } from 'drizzle-orm';
import type { AppDb } from '../db';
import { rateLimits } from '../db/schema';

export interface RateLimitPolicy {
	scope: string;
	limit: number;
	windowMs: number;
}

export interface RateLimitResult {
	allowed: boolean;
	remaining: number;
	retryAfterSec: number;
}

export const RATE_LIMIT_POLICIES = {
	codeLookup: { scope: 'lookup', limit: 60, windowMs: 60 * 1000 },
	finderReport: { scope: 'report', limit: 10, windowMs: 10 * 60 * 1000 },
	ownerLogin: { scope: 'login', limit: 15, windowMs: 15 * 60 * 1000 }
} as const satisfies Record<string, RateLimitPolicy>;

async function hashKey(scope: string, ip: string): Promise<string> {
	const data = new TextEncoder().encode(`arvo-rl:${scope}:${ip}`);
	const digest = await crypto.subtle.digest('SHA-256', data);
	const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
	return `${scope}:${hex.slice(0, 32)}`;
}

/**
 * Fixed-window per-IP rate limiter backed by SQLite/Turso.
 * Stores only hashed IP keys and prunes expired records automatically for short retention.
 */
export async function checkRateLimit(
	db: AppDb,
	ip: string,
	policy: RateLimitPolicy
): Promise<RateLimitResult> {
	const now = Date.now();
	const key = await hashKey(policy.scope, ip || 'unknown');

	// Opportunistically clean expired entries so IP hashes are not retained
	await db.delete(rateLimits).where(lt(rateLimits.resetAt, now));

	const [existing] = await db.select().from(rateLimits).where(eq(rateLimits.key, key)).limit(1);

	if (!existing || existing.resetAt <= now) {
		const resetAt = now + policy.windowMs;
		await db
			.insert(rateLimits)
			.values({ key, count: 1, resetAt })
			.onConflictDoUpdate({
				target: rateLimits.key,
				set: { count: 1, resetAt }
			});

		return {
			allowed: true,
			remaining: Math.max(0, policy.limit - 1),
			retryAfterSec: Math.ceil(policy.windowMs / 1000)
		};
	}

	const nextCount = existing.count + 1;
	const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));

	if (nextCount > policy.limit) {
		return {
			allowed: false,
			remaining: 0,
			retryAfterSec
		};
	}

	await db.update(rateLimits).set({ count: nextCount }).where(eq(rateLimits.key, key));

	return {
		allowed: true,
		remaining: Math.max(0, policy.limit - nextCount),
		retryAfterSec
	};
}

export function extractClientIp(request: Request, fallbackAddress?: string): string {
	const cfIp = request.headers.get('cf-connecting-ip');
	if (cfIp) return cfIp.trim();
	const forwarded = request.headers.get('x-forwarded-for');
	if (forwarded) return forwarded.split(',')[0].trim();
	return fallbackAddress || '127.0.0.1';
}
