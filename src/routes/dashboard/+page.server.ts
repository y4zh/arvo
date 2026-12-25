import { getServerContext } from '$lib/server/http';
import { listOwnerItems } from '$lib/server/services/owner-items';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const owner = event.locals.user!;
	const { db } = getServerContext(event);
	const q = (event.url.searchParams.get('q') ?? '').trim();

	const { items, counts } = await listOwnerItems(db, owner.id, q);

	return {
		q,
		counts,
		items: items.map((item) => ({
			id: item.id,
			code: item.code,
			name: item.name,
			category: item.category,
			photoUrl: item.photoUrl,
			status: item.status,
			lastLocation: item.lastLocation,
			updatedAt: item.updatedAt.toISOString()
		}))
	};
};
