import { fail, redirect } from '@sveltejs/kit';
import { formatZodErrors, getServerContext } from '$lib/server/http';
import { createOwnerItem } from '$lib/server/services/owner-items';
import { saveUploadedPhoto } from '$lib/server/storage/media';
import { itemInputSchema } from '$lib/utils/validation';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async (event) => {
		const owner = event.locals.user!;
		const { db, env } = getServerContext(event);
		const formData = await event.request.formData();

		let photoUrl = String(formData.get('photoUrl') ?? '').trim() || null;
		const uploadedFile = formData.get('photoFile');
		if (!photoUrl && uploadedFile instanceof File && uploadedFile.size > 0) {
			try {
				const saved = await saveUploadedPhoto(uploadedFile, env, event.platform);
				photoUrl = saved.url;
			} catch (err) {
				return fail(400, {
					error: err instanceof Error ? err.message : 'Gagal mengunggah foto barang.'
				});
			}
		}

		// Only allow safe local media paths or seed paths
		if (photoUrl && !photoUrl.startsWith('/api/media/') && !photoUrl.startsWith('/seed/')) {
			photoUrl = null;
		}

		const parsed = itemInputSchema.safeParse({
			name: String(formData.get('name') ?? ''),
			category: String(formData.get('category') ?? ''),
			description: String(formData.get('description') ?? ''),
			photoUrl,
			status: String(formData.get('status') ?? 'aman'),
			lastLocation: String(formData.get('lastLocation') ?? ''),
			chronology: String(formData.get('chronology') ?? ''),
			showWhatsapp: formData.get('showWhatsapp') === 'on',
			showInstagram: formData.get('showInstagram') === 'on'
		});

		if (!parsed.success) {
			return fail(400, formatZodErrors(parsed.error));
		}

		const created = await createOwnerItem(db, owner.id, {
			name: parsed.data.name,
			category: parsed.data.category,
			description: parsed.data.description,
			photoUrl: parsed.data.photoUrl ?? null,
			status: parsed.data.status,
			lastLocation: parsed.data.lastLocation,
			chronology: parsed.data.chronology,
			showWhatsapp: parsed.data.showWhatsapp,
			showInstagram: parsed.data.showInstagram
		});

		throw redirect(303, `/dashboard/barang/${encodeURIComponent(created.id)}`);
	}
};
