import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: './tests/e2e',
	fullyParallel: false,
	workers: 1,
	retries: 0,
	timeout: 45_000,
	reporter: [['list']],
	use: {
		baseURL: 'http://localhost:5173',
		viewport: { width: 390, height: 844 },
		launchOptions: {
			executablePath: process.env.PLAYWRIGHT_CHROME_PATH || '/usr/bin/google-chrome',
			args: ['--no-sandbox', '--disable-setuid-sandbox']
		},
		trace: 'retain-on-failure'
	},
	webServer: {
		command: 'npm run dev -- --host localhost --port 5173',
		url: 'http://localhost:5173',
		reuseExistingServer: false,
		timeout: 30_000
	}
});
