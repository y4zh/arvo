// arvo Service Worker: PWA installability + Web Push notifications
// Intentionally avoids caching authenticated or dynamic HTML/API responses.

self.addEventListener('install', () => {
	self.skipWaiting();
});

self.addEventListener('activate', (event) => {
	event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
	let payload = {
		title: 'arvo',
		body: 'Ada laporan penemu baru untuk barang Anda.',
		url: '/dashboard/laporan'
	};

	if (event.data) {
		try {
			const parsed = event.data.json();
			payload = {
				title: parsed.title || payload.title,
				body: parsed.body || payload.body,
				url: parsed.url || payload.url
			};
		} catch {
			const text = event.data.text();
			if (text) payload.body = text;
		}
	}

	event.waitUntil(
		self.registration.showNotification(payload.title, {
			body: payload.body,
			icon: '/icon-192.png',
			badge: '/favicon.png',
			data: { url: payload.url }
		})
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const targetUrl = (event.notification.data && event.notification.data.url) || '/dashboard/laporan';

	event.waitUntil(
		self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
			for (const client of clients) {
				if ('focus' in client) {
					client.navigate(targetUrl);
					return client.focus();
				}
			}
			if (self.clients.openWindow) {
				return self.clients.openWindow(targetUrl);
			}
		})
	);
});
