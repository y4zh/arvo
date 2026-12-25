// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Locals {
			user: {
				id: string;
				email: string;
				name: string;
				displayName: string;
				whatsappNumber: string | null;
				instagramHandle: string | null;
				notifyPush: boolean;
				notifyEmail: boolean;
			} | null;
			session: {
				id: string;
				userId: string;
				expiresAt: Date;
			} | null;
			clientIp: string;
		}
		interface Platform {
			env?: {
				DATABASE_URL?: string;
				DATABASE_AUTH_TOKEN?: string;
				TURSO_DATABASE_URL?: string;
				TURSO_AUTH_TOKEN?: string;
				BETTER_AUTH_SECRET?: string;
				BETTER_AUTH_URL?: string;
				PUBLIC_APP_NAME?: string;
				PUBLIC_APP_DOMAIN?: string;
				PUBLIC_APP_ORIGIN?: string;
				R2_ACCOUNT_ID?: string;
				R2_ACCESS_KEY_ID?: string;
				R2_SECRET_ACCESS_KEY?: string;
				R2_BUCKET?: string;
				R2_PUBLIC_URL?: string;
				VAPID_PUBLIC_KEY?: string;
				VAPID_PRIVATE_KEY?: string;
				VAPID_SUBJECT?: string;
				RESEND_API_KEY?: string;
				RESEND_FROM_EMAIL?: string;
				ARVO_R2?: R2Bucket;
			};
			context?: ExecutionContext;
		}
	}
}

export {};
