import { json } from '@sveltejs/kit';
import { getServerContext, requireApiUser } from '$lib/server/http';
import { saveUploadedPhoto } from '$lib/server/storage/media';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const authCheck = requireApiUser(event);
	if (!authCheck.ok) return authCheck.response;

	let formData: FormData;
	try {
		formData = await event.request.formData();
	} catch {
		return json({ error: 'Permintaan unggah foto tidak valid.' }, { status: 400 });
	}

	const file = formData.get('photo');
	if (!(file instanceof File)) {
		return json({ error: 'Pilih file foto terlebih dahulu.' }, { status: 400 });
	}

	const { env } = getServerContext(event);

	try {
		const saved = await saveUploadedPhoto(file, env, event.platform);
		return json({ url: saved.url }, { status: 201 });
	} catch (err) {
		const message =
			err instanceof Error ? err.message : 'Gagal mengunggah foto. Coba lagi dengan file lain.';
		return json({ error: message }, { status: 400 });
	}
};
