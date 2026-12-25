import { eq, inArray } from 'drizzle-orm';
import type { AppDb } from '../db';
import { pushSubscriptions } from '../db/schema';
import type { RuntimeEnv } from '../env';
import { sendBackupEmail, type EmailDispatchResult } from './email';
import { sendWebPushNotifications, type WebPushDispatchResult } from './web-push';

export interface NotificationOutcome {
	push: WebPushDispatchResult;
	email: EmailDispatchResult;
}

export async function notifyOwnerOfReport(params: {
	db: AppDb;
	env: RuntimeEnv;
	owner: {
		id: string;
		email: string;
		displayName: string;
		notifyPush: boolean;
		notifyEmail: boolean;
	};
	item: {
		id: string;
		name: string;
		code: string;
	};
	report: {
		finderName: string;
		locationFound: string;
		message: string;
	};
}): Promise<NotificationOutcome> {
	const origin = params.env.PUBLIC_APP_ORIGIN || `https://${params.env.PUBLIC_APP_DOMAIN}`;
	const dashboardUrl = `${origin.replace(/\/$/, '')}/dashboard/laporan`;

	let pushResult: WebPushDispatchResult = {
		configured: false,
		attempted: 0,
		sent: 0,
		expiredSubscriptionIds: [],
		reason: 'Notifikasi push dinonaktifkan oleh pemilik.'
	};

	if (params.owner.notifyPush) {
		const subs = await params.db
			.select()
			.from(pushSubscriptions)
			.where(eq(pushSubscriptions.userId, params.owner.id));

		pushResult = await sendWebPushNotifications(
			subs.map((s) => ({
				id: s.id,
				endpoint: s.endpoint,
				p256dh: s.p256dh,
				auth: s.auth
			})),
			{
				title: `Info baru: ${params.item.name}`,
				body: `${params.report.locationFound}. ${params.report.message}`.slice(0, 140),
				url: '/dashboard/laporan'
			},
			params.env
		);

		if (pushResult.expiredSubscriptionIds.length > 0) {
			await params.db
				.delete(pushSubscriptions)
				.where(inArray(pushSubscriptions.id, pushResult.expiredSubscriptionIds));
		}
	}

	// Backup email only sent if push did not deliver to any device and email notifications are enabled
	let emailResult: EmailDispatchResult = {
		configured: Boolean(params.env.RESEND_API_KEY),
		sent: false,
		reason:
			pushResult.sent > 0
				? 'Notifikasi push berhasil terkirim, email cadangan tidak perlu dikirim.'
				: 'Email cadangan dinonaktifkan oleh pemilik.'
	};

	if (pushResult.sent === 0 && params.owner.notifyEmail) {
		emailResult = await sendBackupEmail(
			{
				to: params.owner.email,
				ownerName: params.owner.displayName || 'Pemilik',
				itemName: params.item.name,
				itemCode: params.item.code,
				finderName: params.report.finderName,
				locationFound: params.report.locationFound,
				message: params.report.message,
				dashboardUrl
			},
			params.env
		);
	}

	return { push: pushResult, email: emailResult };
}
