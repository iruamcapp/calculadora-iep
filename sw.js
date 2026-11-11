// Guarda os arquivos do app para funcionar sem internet.
// Ao mudar qualquer arquivo do app, aumente a versão do CACHE para os celulares baixarem a nova versão.
const CACHE = 'iep-v4';
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './css/estilo.css',
  './js/app.js',
  './js/numeros.js',
  './js/calculo.js',
  './js/classificacao.js',
  './js/estado.js',
  './js/backup.js',
  './js/lancamento.js',
  './js/estatisticas.js',
  './js/vendor/gsap.min.js',
  './js/ui/comum.js',
  './js/ui/lotes.js',
  './js/ui/formulario-lote.js',
  './js/ui/estatisticas.js',
  './js/ui/grafico.js',
  './js/ui/calculadora.js',
  './js/ui/configuracoes.js',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' busca direto do servidor, para não misturar arquivos novos com antigos do cache HTTP.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((url) => new Request(url, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
