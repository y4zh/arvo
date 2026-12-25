import { desc, eq } from 'drizzle-orm';
import { isValidCanonicalCode, normalizeCodeInput } from '$lib/utils/code';
import {
	buildInstagramUrl,
	buildWhatsappUrl,
	getFirstName,
	normalizeInstagramHandle
} from '$lib/utils/format';
import type { AppDb } from '../db';
import { items, user } from '../db/schema';

export interface PublicLostItemSummary {
	code: string;
	name: string;
	category: string;
	photoUrl: string | null;
	lastLocation: string;
	updatedAt: string;
}

export interface PublicSafeItemPayload {
	status: 'aman';
	code: string;
	name: string;
	category: string;
	description: string;
	photoUrl: string | null;
	ownerFirstName: string;
}

export interface PublicLostItemContacts {
	whatsappUrl?: string;
	instagramUrl?: string;
	instagramHandle?: string;
}

export interface PublicLostItemPayload {
	status: 'hilang';
	code: string;
	name: string;
	category: string;
	description: string;
	photoUrl: string | null;
	ownerFirstName: string;
	lastLocation: string;
	chronology: string;
	updatedAt: string;
	contacts: PublicLostItemContacts;
}

export type PublicItemPayload = PublicSafeItemPayload | PublicLostItemPayload;

/**
 * Returns ONLY items currently marked as Hilang.
 * Never returns Aman items or any owner contact details.
 */
export async function listPublicLostItems(db: AppDb): Promise<PublicLostItemSummary[]> {
	const rows = await db
		.select({
			code: items.code,
			name: items.name,
			category: items.category,
			photoUrl: items.photoUrl,
			lastLocation: items.lastLocation,
			updatedAt: items.updatedAt
		})
		.from(items)
		.where(eq(items.status, 'hilang'))
		.orderBy(desc(items.updatedAt));

	return rows.map((row) => ({
		code: row.code,
		name: row.name,
		category: row.category,
		photoUrl: row.photoUrl,
		lastLocation: row.lastLocation,
		updatedAt: row.updatedAt.toISOString()
	}));
}

/**
 * Server-enforced privacy projection for public item lookup.
 * SECURITY INVARIANT: When status is 'aman', owner WhatsApp, Instagram, location, and chronology
 * are NEVER included in the returned object.
 */
export async function getPublicItemByCode(
	db: AppDb,
	rawCode: string
): Promise<PublicItemPayload | null> {
	const normalized = normalizeCodeInput(rawCode);
	if (!isValidCanonicalCode(normalized)) {
		return null;
	}

	const [row] = await db
		.select({
			code: items.code,
			name: items.name,
			category: items.category,
			description: items.description,
			photoUrl: items.photoUrl,
			status: items.status,
			lastLocation: items.lastLocation,
			chronology: items.chronology,
			showWhatsapp: items.showWhatsapp,
			showInstagram: items.showInstagram,
			updatedAt: items.updatedAt,
			ownerDisplayName: user.displayName,
			ownerName: user.name,
			ownerWhatsapp: user.whatsappNumber,
			ownerInstagram: user.instagramHandle
		})
		.from(items)
		.innerJoin(user, eq(items.userId, user.id))
		.where(eq(items.code, normalized))
		.limit(1);

	if (!row) {
		return null;
	}

	const ownerFirstName = getFirstName(row.ownerDisplayName || row.ownerName);

	if (row.status === 'aman') {
		return {
			status: 'aman',
			code: row.code,
			name: row.name,
			category: row.category,
			description: row.description,
			photoUrl: row.photoUrl,
			ownerFirstName
		};
	}

	const contacts: PublicLostItemContacts = {};

	if (row.showWhatsapp && row.ownerWhatsapp) {
		const waUrl = buildWhatsappUrl({
			phone: row.ownerWhatsapp,
			ownerFirstName,
			itemName: row.name,
			itemCode: row.code
		});
		if (waUrl) {
			contacts.whatsappUrl = waUrl;
		}
	}

	if (row.showInstagram && row.ownerInstagram) {
		const cleanHandle = normalizeInstagramHandle(row.ownerInstagram);
		if (cleanHandle) {
			contacts.instagramHandle = cleanHandle;
			contacts.instagramUrl = buildInstagramUrl(cleanHandle);
		}
	}

	return {
		status: 'hilang',
		code: row.code,
		name: row.name,
		category: row.category,
		description: row.description,
		photoUrl: row.photoUrl,
		ownerFirstName,
		lastLocation: row.lastLocation,
		chronology: row.chronology,
		updatedAt: row.updatedAt.toISOString(),
		contacts
	};
}
