import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
	test: {
		include: ['tests/unit/**/*.test.ts'],
		environment: 'node',
		pool: 'forks'
	},
	resolve: {
		alias: {
			$lib: path.resolve(__dirname, 'src/lib'),
			'$env/dynamic/public': path.resolve(__dirname, 'tests/unit/mocks/env-public.ts'),
			'$env/dynamic/private': path.resolve(__dirname, 'tests/unit/mocks/env-private.ts')
		}
	}
});
