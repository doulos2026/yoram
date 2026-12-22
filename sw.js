// 앱 설치 조건을 위한 최소한의 서비스 워커 (내용을 저장하지 않고 그대로 인터넷에서 불러옴)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { e.respondWith(fetch(e.request)); });
