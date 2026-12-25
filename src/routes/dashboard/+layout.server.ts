import { redirect } from '@sveltejs/kit';
import { getServerContext } from '$lib/server/http';
import { countUnreadOwnerReports } from '$lib/server/services/reports';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
	if (!event.locals.user) {
		throw redirect(303, '/login');
	}

	const { db, env } = getServerContext(event);
	const unreadReports = await countUnreadOwnerReports(db, event.locals.user.id);

	return {
		appName: env.PUBLIC_APP_NAME,
		appDomain: env.PUBLIC_APP_DOMAIN,
		owner: {
			id: event.locals.user.id,
			displayName: event.locals.user.displayName,
			email: event.locals.user.email,
			hasWhatsapp: Boolean(event.locals.user.whatsappNumber),
			hasInstagram: Boolean(event.locals.user.instagramHandle),
			whatsappNumber: event.locals.user.whatsappNumber || '',
			instagramHandle: event.locals.user.instagramHandle || ''
		},
		unreadReports
	};
};
