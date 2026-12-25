import 'dotenv/config';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { getDb, resolveDbConfig } from './index';

async function runMigrations() {
	const config = resolveDbConfig(process.env);
	console.log(`[arvo] Menjalankan migrasi database ke ${config.url} ...`);
	const db = getDb(process.env);
	await migrate(db, { migrationsFolder: './drizzle' });
	console.log('[arvo] Migrasi selesai.');
}

runMigrations().catch((error) => {
	console.error('[arvo] Gagal menjalankan migrasi:', error);
	process.exit(1);
});
