import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Better Auth core tables + owner profile fields
export const user = sqliteTable('user', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	email: text('email').notNull().unique(),
	emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
	image: text('image'),
	displayName: text('display_name').notNull().default(''),
	whatsappNumber: text('whatsapp_number'),
	instagramHandle: text('instagram_handle'),
	notifyPush: integer('notify_push', { mode: 'boolean' }).notNull().default(true),
	notifyEmail: integer('notify_email', { mode: 'boolean' }).notNull().default(true),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

export const session = sqliteTable('session', {
	id: text('id').primaryKey(),
	expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
	token: text('token').notNull().unique(),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
	ipAddress: text('ip_address'),
	userAgent: text('user_agent'),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' })
});

export const account = sqliteTable('account', {
	id: text('id').primaryKey(),
	accountId: text('account_id').notNull(),
	providerId: text('provider_id').notNull(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	accessToken: text('access_token'),
	refreshToken: text('refresh_token'),
	idToken: text('id_token'),
	accessTokenExpiresAt: integer('access_token_expires_at', { mode: 'timestamp_ms' }),
	refreshTokenExpiresAt: integer('refresh_token_expires_at', { mode: 'timestamp_ms' }),
	scope: text('scope'),
	password: text('password'),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

export const verification = sqliteTable('verification', {
	id: text('id').primaryKey(),
	identifier: text('identifier').notNull(),
	value: text('value').notNull(),
	expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
});

// Permanent registry of all issued item codes so deleted item codes are never reused
export const usedCodes = sqliteTable('used_codes', {
	code: text('code').primaryKey(),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
});

export const items = sqliteTable('items', {
	id: text('id').primaryKey(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	code: text('code').notNull().unique(),
	name: text('name').notNull(),
	category: text('category').notNull(),
	description: text('description').notNull().default(''),
	photoUrl: text('photo_url'),
	status: text('status', { enum: ['aman', 'hilang'] }).notNull().default('aman'),
	lastLocation: text('last_location').notNull().default(''),
	chronology: text('chronology').notNull().default(''),
	showWhatsapp: integer('show_whatsapp', { mode: 'boolean' }).notNull().default(true),
	showInstagram: integer('show_instagram', { mode: 'boolean' }).notNull().default(true),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

export const reports = sqliteTable('reports', {
	id: text('id').primaryKey(),
	itemId: text('item_id')
		.notNull()
		.references(() => items.id, { onDelete: 'cascade' }),
	finderName: text('finder_name').notNull().default(''),
	locationFound: text('location_found').notNull(),
	message: text('message').notNull(),
	isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
});

export const pushSubscriptions = sqliteTable('push_subscriptions', {
	id: text('id').primaryKey(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	endpoint: text('endpoint').notNull().unique(),
	p256dh: text('p256dh').notNull(),
	auth: text('auth').notNull(),
	userAgent: text('user_agent').notNull().default(''),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
});

// Ephemeral per-IP rate limit counters with hashed IP keys and short TTL
export const rateLimits = sqliteTable('rate_limits', {
	key: text('key').primaryKey(),
	count: integer('count').notNull().default(1),
	resetAt: integer('reset_at').notNull()
});

export type UserRecord = typeof user.$inferSelect;
export type ItemRecord = typeof items.$inferSelect;
export type ReportRecord = typeof reports.$inferSelect;
export type PushSubscriptionRecord = typeof pushSubscriptions.$inferSelect;
