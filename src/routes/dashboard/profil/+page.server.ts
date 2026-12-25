import { fail } from '@sveltejs/kit';
import { isResendConfigured, isWebPushConfigured } from '$lib/server/env';
import { formatZodErrors, getServerContext } from '$lib/server/http';
import {
	getOwnerProfile,
	listOwnerPushSubscriptions,
	updateOwnerProfile
} from '$lib/server/services/profile';
import { ownerProfileSchema } from '$lib/utils/validation';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const owner = event.locals.user!;
	const { db, env } = getServerContext(event);

	const profile = await getOwnerProfile(db, owner.id);
	const subscriptions = await listOwnerPushSubscriptions(db, owner.id);
	const pushConfigured = isWebPushConfigured(env);
	const emailConfigured = isResendConfigured(env);

	return {
		profile: profile ?? {
			id: owner.id,
			email: owner.email,
			displayName: owner.displayName,
			whatsappNumber: owner.whatsappNumber || '',
			instagramHandle: owner.instagramHandle || '',
			notifyPush: owner.notifyPush,
			notifyEmail: owner.notifyEmail
		},
		subscriptions,
		pushConfigured,
		vapidPublicKey: pushConfigured ? env.VAPID_PUBLIC_KEY! : null,
		emailConfigured
	};
};

export const actions: Actions = {
	save: async (event) => {
		const owner = event.locals.user!;
		const { db } = getServerContext(event);
		const formData = await event.request.formData();

		const parsed = ownerProfileSchema.safeParse({
			displayName: String(formData.get('displayName') ?? ''),
			whatsappNumber: String(formData.get('whatsappNumber') ?? ''),
			instagramHandle: String(formData.get('instagramHandle') ?? ''),
			notifyPush: formData.get('notifyPush') === 'on',
			notifyEmail: formData.get('notifyEmail') === 'on'
		});

		if (!parsed.success) {
			return fail(400, formatZodErrors(parsed.error));
		}

		await updateOwnerProfile(db, owner.id, parsed.data);

		return {
			saved: true,
			message: 'Profil dan pengaturan notifikasi berhasil disimpan.'
		};
	}
};
