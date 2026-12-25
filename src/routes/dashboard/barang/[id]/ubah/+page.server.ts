import { error, fail, redirect } from '@sveltejs/kit';
import { formatZodErrors, getServerContext } from '$lib/server/http';
import {
	deleteOwnerItem,
	getOwnerItemById,
	updateOwnerItem
} from '$lib/server/services/owner-items';
import { deleteUploadedPhotoByUrl, saveUploadedPhoto } from '$lib/server/storage/media';
import { itemInputSchema } from '$lib/utils/validation';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const owner = event.locals.user!;
	const { db } = getServerContext(event);

	const item = await getOwnerItemById(db, owner.id, event.params.id);
	if (!item) {
		throw error(404, 'Barang tidak ditemukan.');
	}

	const presetStatus = event.url.searchParams.get('status');
	const initialStatus =
		presetStatus === 'hilang' || presetStatus === 'aman' ? presetStatus : item.status;

	return {
		item: {
			id: item.id,
			code: item.code,
			name: item.name,
			category: item.category,
			description: item.description,
			photoUrl: item.photoUrl,
			status: initialStatus,
			lastLocation: item.lastLocation,
			chronology: item.chronology,
			showWhatsapp: item.showWhatsapp,
			showInstagram: item.showInstagram
		}
	};
};

export const actions: Actions = {
	update: async (event) => {
		const owner = event.locals.user!;
		const { db, env } = getServerContext(event);
		const formData = await event.request.formData();

		let photoUrl = String(formData.get('photoUrl') ?? '').trim() || null;
		const uploadedFile = formData.get('photoFile');
		if (uploadedFile instanceof File && uploadedFile.size > 0) {
			try {
				const saved = await saveUploadedPhoto(uploadedFile, env, event.platform);
				photoUrl = saved.url;
			} catch (err) {
				return fail(400, {
					error: err instanceof Error ? err.message : 'Gagal mengunggah foto barang.'
				});
			}
		}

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

		const result = await updateOwnerItem(db, owner.id, event.params.id, {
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

		if (!result) {
			return fail(404, { error: 'Barang tidak ditemukan.' });
		}

		if (result.previousPhotoUrl) {
			await deleteUploadedPhotoByUrl(result.previousPhotoUrl, env, event.platform);
		}

		throw redirect(303, `/dashboard/barang/${encodeURIComponent(result.updated.id)}`);
	},

	delete: async (event) => {
		const owner = event.locals.user!;
		const { db, env } = getServerContext(event);

		const deleted = await deleteOwnerItem(db, owner.id, event.params.id);
		if (!deleted) {
			return fail(404, { error: 'Barang tidak ditemukan.' });
		}

		await deleteUploadedPhotoByUrl(deleted.photoUrl, env, event.platform);
		throw redirect(303, '/dashboard');
	}
};
