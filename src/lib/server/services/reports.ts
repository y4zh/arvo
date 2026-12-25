import { and, desc, eq, sql } from 'drizzle-orm';
import { isValidCanonicalCode, normalizeCodeInput } from '$lib/utils/code';
import type { AppDb } from '../db';
import { items, reports, user } from '../db/schema';
import type { RuntimeEnv } from '../env';
import { notifyOwnerOfReport, type NotificationOutcome } from '../notifications';

export interface OwnerReportView {
	id: string;
	itemId: string;
	itemName: string;
	itemCode: string;
	itemStatus: 'aman' | 'hilang';
	finderName: string;
	locationFound: string;
	message: string;
	isRead: boolean;
	createdAt: string;
}

export interface SubmitReportResult {
	ok: boolean;
	notFound?: boolean;
	honeypotTriggered?: boolean;
	reportId?: string;
	notifications?: NotificationOutcome;
}

export async function submitFinderReport(params: {
	db: AppDb;
	env: RuntimeEnv;
	rawCode: string;
	finderName: string;
	locationFound: string;
	message: string;
	honeypot: string;
}): Promise<SubmitReportResult> {
	// Silently accept spam bots filling hidden honeypot without persisting or notifying
	if (params.honeypot.trim().length > 0) {
		return { ok: true, honeypotTriggered: true };
	}

	const code = normalizeCodeInput(params.rawCode);
	if (!isValidCanonicalCode(code)) {
		return { ok: false, notFound: true };
	}

	const [target] = await params.db
		.select({
			itemId: items.id,
			itemName: items.name,
			itemCode: items.code,
			ownerId: user.id,
			ownerEmail: user.email,
			ownerDisplayName: user.displayName,
			ownerName: user.name,
			notifyPush: user.notifyPush,
			notifyEmail: user.notifyEmail
		})
		.from(items)
		.innerJoin(user, eq(items.userId, user.id))
		.where(eq(items.code, code))
		.limit(1);

	if (!target) {
		return { ok: false, notFound: true };
	}

	const reportId = crypto.randomUUID();
	await params.db.insert(reports).values({
		id: reportId,
		itemId: target.itemId,
		finderName: params.finderName.trim(),
		locationFound: params.locationFound.trim(),
		message: params.message.trim(),
		isRead: false,
		createdAt: new Date()
	});

	const notifications = await notifyOwnerOfReport({
		db: params.db,
		env: params.env,
		owner: {
			id: target.ownerId,
			email: target.ownerEmail,
			displayName: target.ownerDisplayName || target.ownerName,
			notifyPush: target.notifyPush,
			notifyEmail: target.notifyEmail
		},
		item: {
			id: target.itemId,
			name: target.itemName,
			code: target.itemCode
		},
		report: {
			finderName: params.finderName.trim(),
			locationFound: params.locationFound.trim(),
			message: params.message.trim()
		}
	});

	return {
		ok: true,
		reportId,
		notifications
	};
}

export async function listOwnerReports(
	db: AppDb,
	userId: string,
	itemId?: string
): Promise<OwnerReportView[]> {
	const condition = itemId
		? and(eq(items.userId, userId), eq(reports.itemId, itemId))
		: eq(items.userId, userId);

	const rows = await db
		.select({
			id: reports.id,
			itemId: reports.itemId,
			itemName: items.name,
			itemCode: items.code,
			itemStatus: items.status,
			finderName: reports.finderName,
			locationFound: reports.locationFound,
			message: reports.message,
			isRead: reports.isRead,
			createdAt: reports.createdAt
		})
		.from(reports)
		.innerJoin(items, eq(reports.itemId, items.id))
		.where(condition)
		.orderBy(desc(reports.createdAt));

	return rows.map((row) => ({
		...row,
		createdAt: row.createdAt.toISOString()
	}));
}

export async function countUnreadOwnerReports(db: AppDb, userId: string): Promise<number> {
	const [row] = await db
		.select({ count: sql<number>`count(*)` })
		.from(reports)
		.innerJoin(items, eq(reports.itemId, items.id))
		.where(and(eq(items.userId, userId), eq(reports.isRead, false)));

	return Number(row?.count ?? 0);
}

export async function markOwnerReportRead(
	db: AppDb,
	userId: string,
	reportId: string,
	isRead = true
): Promise<boolean> {
	const [owned] = await db
		.select({ id: reports.id })
		.from(reports)
		.innerJoin(items, eq(reports.itemId, items.id))
		.where(and(eq(reports.id, reportId), eq(items.userId, userId)))
		.limit(1);

	if (!owned) return false;

	await db.update(reports).set({ isRead }).where(eq(reports.id, reportId));
	return true;
}
