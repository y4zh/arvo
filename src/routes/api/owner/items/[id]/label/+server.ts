import { getPublicItemUrl } from '$lib/config/app';
import { getServerContext, requireApiUser } from '$lib/server/http';
import {
	buildA4SheetSvg,
	buildSingleLabelSvg,
	type LabelSize
} from '$lib/server/qr/label-svg';
import { getOwnerItemById } from '$lib/server/services/owner-items';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	const { db, env } = getServerContext(event);
	const item = await getOwnerItemById(db, authCheck.user.id, event.params.id);
	if (!item) {
		return new Response('Barang tidak ditemukan.', { status: 404 });
	}

	const rawSize = event.url.searchParams.get('size');
	const size: LabelSize = rawSize === '5x5' ? '5x5' : '3x3';
	const isSheet = event.url.searchParams.get('sheet') === '1';
	const isDownload = event.url.searchParams.get('download') === '1';

	const domain = env.PUBLIC_APP_DOMAIN;
	const targetUrl = getPublicItemUrl(item.code, `https://${domain}`);

	const svg = isSheet
		? buildA4SheetSvg({
				url: targetUrl,
				code: item.code,
				itemName: item.name,
				domain,
				size
			})
		: buildSingleLabelSvg({
				url: targetUrl,
				code: item.code,
				domain,
				size
			});

	const filename = isSheet
		? `arvo-lembar-a4-${item.code.toLowerCase()}-${size}.svg`
		: `arvo-label-${item.code.toLowerCase()}-${size}.svg`;

	const headers: Record<string, string> = {
		'Content-Type': 'image/svg+xml; charset=utf-8',
		'Cache-Control': 'private, no-store',
		'X-Content-Type-Options': 'nosniff'
	};

	if (isDownload) {
		headers['Content-Disposition'] = `attachment; filename="${filename}"`;
	}

	return new Response(svg, { status: 200, headers });
};
