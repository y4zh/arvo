import { isResendConfigured, type RuntimeEnv } from '../env';

export interface BackupEmailParams {
	to: string;
	ownerName: string;
	itemName: string;
	itemCode: string;
	finderName: string;
	locationFound: string;
	message: string;
	dashboardUrl: string;
}

export interface EmailDispatchResult {
	configured: boolean;
	sent: boolean;
	reason?: string;
}

/**
 * Sends a backup notification email through Resend only when RESEND_API_KEY is configured.
 * Never fakes delivery when credentials are missing.
 */
export async function sendBackupEmail(
	params: BackupEmailParams,
	env: RuntimeEnv
): Promise<EmailDispatchResult> {
	if (!isResendConfigured(env)) {
		return {
			configured: false,
			sent: false,
			reason: 'RESEND_API_KEY belum dikonfigurasi pada environment variable.'
		};
	}

	const from =
		env.RESEND_FROM_EMAIL || `${env.PUBLIC_APP_NAME} <notifikasi@${env.PUBLIC_APP_DOMAIN}>`;

	const finderLabel = params.finderName.trim() || 'Penemu anonim';
	const text = [
		`Halo ${params.ownerName},`,
		'',
		`Ada laporan baru untuk barang "${params.itemName}" (${params.itemCode}).`,
		'',
		`Nama penemu: ${finderLabel}`,
		`Lokasi ditemukan: ${params.locationFound}`,
		`Pesan: ${params.message}`,
		'',
		`Lihat laporan di dasbor: ${params.dashboardUrl}`
	].join('\n');

	try {
		const response = await fetch('https://api.resend.com/emails', {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${env.RESEND_API_KEY!}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				from,
				to: [params.to],
				subject: `[${env.PUBLIC_APP_NAME}] Info baru untuk ${params.itemName} (${params.itemCode})`,
				text
			})
		});

		if (!response.ok) {
			console.error('[arvo:email] gagal kirim email cadangan', {
				stage: 'resend_http_error',
				status: response.status
			});
			return {
				configured: true,
				sent: false,
				reason: `Resend mengembalikan status ${response.status}.`
			};
		}

		return { configured: true, sent: true };
	} catch {
		console.error('[arvo:email] gagal kirim email cadangan', {
			stage: 'resend_network_error'
		});
		return {
			configured: true,
			sent: false,
			reason: 'Gagal terhubung ke server Resend.'
		};
	}
}
