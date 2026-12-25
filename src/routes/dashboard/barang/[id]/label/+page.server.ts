import { error } from '@sveltejs/kit';
import { getPublicItemUrl } from '$lib/config/app';
import { getServerContext } from '$lib/server/http';
import { buildQrOnlySvg } from '$lib/server/qr/label-svg';
import { getOwnerItemById } from '$lib/server/services/owner-items';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const owner = event.locals.user!;
	const { db, env } = getServerContext(event);

	const item = await getOwnerItemById(db, owner.id, event.params.id);
	if (!item) {
		throw error(404, 'Barang tidak ditemukan.');
	}

	const publicQrUrl = getPublicItemUrl(item.code, `https://${env.PUBLIC_APP_DOMAIN}`);
	const qrSvg = buildQrOnlySvg(publicQrUrl);

	return {
		item: {
			id: item.id,
			code: item.code,
			name: item.name
		},
		publicQrUrl,
		qrSvg
	};
};
