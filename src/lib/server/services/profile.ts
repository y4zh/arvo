import { and, desc, eq } from 'drizzle-orm';
import { normalizeInstagramHandle, normalizeWhatsappNumber } from '$lib/utils/format';
import type { AppDb } from '../db';
import { pushSubscriptions, user } from '../db/schema';

export interface OwnerProfileView {
	id: string;
	email: string;
	displayName: string;
	whatsappNumber: string;
	instagramHandle: string;
	notifyPush: boolean;
	notifyEmail: boolean;
}

export async function getOwnerProfile(db: AppDb, userId: string): Promise<OwnerProfileView | null> {
	const [row] = await db
		.select({
			id: user.id,
			email: user.email,
			name: user.name,
			displayName: user.displayName,
			whatsappNumber: user.whatsappNumber,
			instagramHandle: user.instagramHandle,
			notifyPush: user.notifyPush,
			notifyEmail: user.notifyEmail
		})
		.from(user)
		.where(eq(user.id, userId))
		.limit(1);

	if (!row) return null;

	return {
		id: row.id,
		email: row.email,
		displayName: row.displayName || row.name,
		whatsappNumber: row.whatsappNumber || '',
		instagramHandle: row.instagramHandle || '',
		notifyPush: row.notifyPush,
		notifyEmail: row.notifyEmail
	};
}

export async function updateOwnerProfile(
	db: AppDb,
	userId: string,
	input: {
		displayName: string;
		whatsappNumber: string;
		instagramHandle: string;
		notifyPush: boolean;
		notifyEmail: boolean;
	}
): Promise<OwnerProfileView | null> {
	const normalizedWa = input.whatsappNumber.trim()
		? normalizeWhatsappNumber(input.whatsappNumber)
		: null;
	const normalizedIg = input.instagramHandle.trim()
		? normalizeInstagramHandle(input.instagramHandle)
		: null;

	await db
		.update(user)
		.set({
			name: input.displayName.trim(),
			displayName: input.displayName.trim(),
			whatsappNumber: normalizedWa,
			instagramHandle: normalizedIg,
			notifyPush: input.notifyPush,
			notifyEmail: input.notifyEmail,
			updatedAt: new Date()
		})
		.where(eq(user.id, userId));

	return getOwnerProfile(db, userId);
}

export async function listOwnerPushSubscriptions(db: AppDb, userId: string) {
	const rows = await db
		.select({
			id: pushSubscriptions.id,
			endpoint: pushSubscriptions.endpoint,
			userAgent: pushSubscriptions.userAgent,
			createdAt: pushSubscriptions.createdAt
		})
		.from(pushSubscriptions)
		.where(eq(pushSubscriptions.userId, userId))
		.orderBy(desc(pushSubscriptions.createdAt));

	return rows.map((row) => ({
		...row,
		createdAt: row.createdAt.toISOString()
	}));
}

export async function saveOwnerPushSubscription(
	db: AppDb,
	userId: string,
	sub: { endpoint: string; p256dh: string; auth: string },
	userAgent: string
) {
	const now = new Date();
	const id = crypto.randomUUID();

	await db
		.insert(pushSubscriptions)
		.values({
			id,
			userId,
			endpoint: sub.endpoint,
			p256dh: sub.p256dh,
			auth: sub.auth,
			userAgent: userAgent.slice(0, 200),
			createdAt: now
		})
		.onConflictDoUpdate({
			target: pushSubscriptions.endpoint,
			set: {
				userId,
				p256dh: sub.p256dh,
				auth: sub.auth,
				userAgent: userAgent.slice(0, 200)
			}
		});
}

export async function removeOwnerPushSubscription(
	db: AppDb,
	userId: string,
	target: { id?: string; endpoint?: string }
): Promise<boolean> {
	if (target.id) {
		const res = await db
			.delete(pushSubscriptions)
			.where(and(eq(pushSubscriptions.id, target.id), eq(pushSubscriptions.userId, userId)))
			.returning({ id: pushSubscriptions.id });
		return res.length > 0;
	}
	if (target.endpoint) {
		const res = await db
			.delete(pushSubscriptions)
			.where(
				and(eq(pushSubscriptions.endpoint, target.endpoint), eq(pushSubscriptions.userId, userId))
			)
			.returning({ id: pushSubscriptions.id });
		return res.length > 0;
	}
	return false;
}
