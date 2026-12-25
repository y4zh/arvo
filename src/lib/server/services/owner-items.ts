import { and, desc, eq } from 'drizzle-orm';
import { generateItemCode, normalizeCodeInput } from '$lib/utils/code';
import type { ItemStatus } from '$lib/utils/validation';
import type { AppDb } from '../db';
import { items, usedCodes, type ItemRecord } from '../db/schema';

export interface OwnerItemCounts {
	total: number;
	aman: number;
	hilang: number;
}

export interface CreateOwnerItemInput {
	name: string;
	category: string;
	description: string;
	photoUrl: string | null;
	status: ItemStatus;
	lastLocation: string;
	chronology: string;
	showWhatsapp: boolean;
	showInstagram: boolean;
}

export interface UpdateOwnerItemInput {
	name: string;
	category: string;
	description: string;
	photoUrl?: string | null;
	status: ItemStatus;
	lastLocation: string;
	chronology: string;
	showWhatsapp: boolean;
	showInstagram: boolean;
}

/**
 * Allocates a fresh ARV-XXXX code that has never been used before (including deleted items).
 */
async function allocateUniqueItemCode(db: AppDb): Promise<string> {
	for (let attempt = 0; attempt < 25; attempt++) {
		const candidate = generateItemCode();
		const [existing] = await db
			.select({ code: usedCodes.code })
			.from(usedCodes)
			.where(eq(usedCodes.code, candidate))
			.limit(1);

		if (!existing) {
			try {
				await db.insert(usedCodes).values({ code: candidate, createdAt: new Date() });
				return candidate;
			} catch {
				// Concurrent insert race; retry with a new random code
			}
		}
	}
	throw new Error('Gagal membuat kode barang unik. Silakan coba lagi.');
}

export async function listOwnerItems(
	db: AppDb,
	userId: string,
	searchQuery?: string
): Promise<{ items: ItemRecord[]; counts: OwnerItemCounts }> {
	const allItems = await db
		.select()
		.from(items)
		.where(eq(items.userId, userId))
		.orderBy(desc(items.updatedAt));

	const counts: OwnerItemCounts = {
		total: allItems.length,
		aman: allItems.filter((i) => i.status === 'aman').length,
		hilang: allItems.filter((i) => i.status === 'hilang').length
	};

	const rawQuery = (searchQuery || '').trim();
	if (!rawQuery) {
		return { items: allItems, counts };
	}

	const lower = rawQuery.toLowerCase();
	const normalizedCode = normalizeCodeInput(rawQuery).toLowerCase();
	const compactQuery = rawQuery.toLowerCase().replace(/[\s-]+/g, '');

	const filtered = allItems.filter((item) => {
		const itemName = item.name.toLowerCase();
		const itemCategory = item.category.toLowerCase();
		const itemCode = item.code.toLowerCase();
		const itemCodeCompact = itemCode.replace(/-/g, '');
		return (
			itemName.includes(lower) ||
			itemCategory.includes(lower) ||
			itemCode.includes(lower) ||
			itemCode.includes(normalizedCode) ||
			itemCodeCompact.includes(compactQuery)
		);
	});

	return { items: filtered, counts };
}

export async function getOwnerItemById(
	db: AppDb,
	userId: string,
	itemId: string
): Promise<ItemRecord | null> {
	const [row] = await db
		.select()
		.from(items)
		.where(and(eq(items.id, itemId), eq(items.userId, userId)))
		.limit(1);
	return row ?? null;
}

export async function createOwnerItem(
	db: AppDb,
	userId: string,
	input: CreateOwnerItemInput
): Promise<ItemRecord> {
	const now = new Date();
	const id = crypto.randomUUID();
	const code = await allocateUniqueItemCode(db);

	const [created] = await db
		.insert(items)
		.values({
			id,
			userId,
			code,
			name: input.name,
			category: input.category,
			description: input.description,
			photoUrl: input.photoUrl,
			status: input.status,
			lastLocation: input.status === 'hilang' ? input.lastLocation : '',
			chronology: input.status === 'hilang' ? input.chronology : '',
			showWhatsapp: input.showWhatsapp,
			showInstagram: input.showInstagram,
			createdAt: now,
			updatedAt: now
		})
		.returning();

	return created;
}

export async function updateOwnerItem(
	db: AppDb,
	userId: string,
	itemId: string,
	input: UpdateOwnerItemInput
): Promise<{ updated: ItemRecord; previousPhotoUrl: string | null } | null> {
	const existing = await getOwnerItemById(db, userId, itemId);
	if (!existing) return null;

	const nextPhotoUrl = input.photoUrl === undefined ? existing.photoUrl : input.photoUrl;
	const previousPhotoUrl =
		existing.photoUrl && existing.photoUrl !== nextPhotoUrl ? existing.photoUrl : null;

	const [updated] = await db
		.update(items)
		.set({
			name: input.name,
			category: input.category,
			description: input.description,
			photoUrl: nextPhotoUrl,
			status: input.status,
			lastLocation: input.status === 'hilang' ? input.lastLocation : existing.lastLocation,
			chronology: input.status === 'hilang' ? input.chronology : existing.chronology,
			showWhatsapp: input.showWhatsapp,
			showInstagram: input.showInstagram,
			updatedAt: new Date()
		})
		.where(and(eq(items.id, itemId), eq(items.userId, userId)))
		.returning();

	return updated ? { updated, previousPhotoUrl } : null;
}

export async function updateOwnerItemStatus(
	db: AppDb,
	userId: string,
	itemId: string,
	status: ItemStatus,
	details?: { lastLocation?: string; chronology?: string }
): Promise<ItemRecord | null> {
	const existing = await getOwnerItemById(db, userId, itemId);
	if (!existing) return null;

	const [updated] = await db
		.update(items)
		.set({
			status,
			lastLocation:
				status === 'hilang'
					? (details?.lastLocation ?? existing.lastLocation)
					: existing.lastLocation,
			chronology:
				status === 'hilang' ? (details?.chronology ?? existing.chronology) : existing.chronology,
			updatedAt: new Date()
		})
		.where(and(eq(items.id, itemId), eq(items.userId, userId)))
		.returning();

	return updated ?? null;
}

/**
 * Permanently deletes an item owned by userId.
 * Keeps its code in `used_codes` so the deleted code is never issued again.
 */
export async function deleteOwnerItem(
	db: AppDb,
	userId: string,
	itemId: string
): Promise<ItemRecord | null> {
	const existing = await getOwnerItemById(db, userId, itemId);
	if (!existing) return null;

	await db.delete(items).where(and(eq(items.id, itemId), eq(items.userId, userId)));
	return existing;
}
