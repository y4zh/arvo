import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from './schema';

export type AppDb = LibSQLDatabase<typeof schema>;

export interface DbConfig {
	url: string;
	authToken?: string;
}

let cachedKey = '';
let cachedClient: Client | null = null;
let cachedDb: AppDb | null = null;

export function resolveDbConfig(envSource?: Record<string, string | undefined>): DbConfig {
	const src = envSource ?? (typeof process !== 'undefined' ? process.env : {});
	const url = src.DATABASE_URL || src.TURSO_DATABASE_URL || 'file:local.db';
	const authToken = src.DATABASE_AUTH_TOKEN || src.TURSO_AUTH_TOKEN || undefined;
	return { url, authToken };
}

export function getDb(envSource?: Record<string, string | undefined>): AppDb {
	const config = resolveDbConfig(envSource);
	const isLocalSqlite = config.url.startsWith('file:') || config.url === ':memory:';

	if (!isLocalSqlite) {
		// On Cloudflare Workers/Pages, create a fresh HTTP libSQL client per request
		// so I/O objects are never reused across request contexts.
		const client = createClient({
			url: config.url,
			authToken: config.authToken
		});
		return drizzle(client, { schema });
	}

	const key = `${config.url}::${config.authToken ? 'auth' : 'noauth'}`;
	if (cachedDb && cachedKey === key) {
		return cachedDb;
	}

	cachedClient = createClient({
		url: config.url,
		authToken: config.authToken
	});
	cachedDb = drizzle(cachedClient, { schema });
	cachedKey = key;

	return cachedDb;
}

export function getLibsqlClient(envSource?: Record<string, string | undefined>): Client {
	const config = resolveDbConfig(envSource);
	if (config.url.startsWith('file:') || config.url === ':memory:') {
		getDb(envSource);
		return cachedClient!;
	}
	return createClient({
		url: config.url,
		authToken: config.authToken
	});
}
