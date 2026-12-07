// sw.js — "service worker": um ajudante que o navegador roda por trás do app.
//
// Por que fica na raiz e não em javascript/: um service worker só controla a pasta
// onde está e as de dentro. Na raiz, ele cuida do app inteiro.
//
// O que ele faz aqui: guarda uma cópia da casca do app (HTML, CSS, JS, ícones).
// - Com internet: sempre busca a versão nova na rede e atualiza a cópia ("rede primeiro").
//   Assim, o que for publicado aparece no celular na próxima abertura.
// - Sem internet: usa a cópia, e o app ainda abre em vez de mostrar o dinossauro do Chrome.
// Os dados (Supabase) NÃO passam por aqui: vão sempre direto à rede.
// As bibliotecas da CDN (Supabase e Chart.js) também são guardadas: sem elas, o app nem abriria offline.

// Aumente este número quando mudar a LISTA abaixo (arquivos novos ou renomeados).
const VERSAO = 'v58';
const CACHE = `financas-${VERSAO}`;
// Mesmos endereços dos <script> no index.html (versões fixas, nunca mudam de conteúdo).
const BIBLIOTECAS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js',
];

const CASCA = [
  './',
  'index.html',
  'css/estilo.css',
  'javascript/app.js',
  'javascript/assinaturas.js',
  'javascript/assinaturas-regras.js',
  'javascript/bancos.js',
  'javascript/carteira.js',
  'javascript/carteira-regras.js',
  'javascript/config.js',
  'javascript/contas.js',
  'javascript/confete.js',
  'javascript/contagem.js',
  'javascript/contas-regras.js',
  'javascript/datas.js',
  'javascript/dinheiro.js',
  'javascript/faturas.js',
  'javascript/deslizante.js',
  'javascript/esqueleto.js',
  'javascript/desfazer.js',
  'javascript/ondulacao.js',
  'javascript/arrastar-valor.js',
  'javascript/realce.js',
  'javascript/categorias.js',
  'javascript/progresso-rolagem.js',
  'javascript/dock.js',
  'javascript/reflexo.js',
  'javascript/tema.js',
  'javascript/titulo.js',
  'javascript/avisos-inicio-regras.js',
  'javascript/frase-gira.js',
  'javascript/ocultar-saldo.js',
  'javascript/valores-ocultos.js',
  'javascript/categorias-regras.js',
  'javascript/rolo.js',
  'javascript/trilho.js',
  'javascript/fade.js',
  'javascript/faturas-regras.js',
  'javascript/formulario.js',
  'javascript/inicio.js',
  'javascript/inicio-regras.js',
  'javascript/investimentos.js',
  'javascript/investimentos-regras.js',
  'javascript/login.js',
  'javascript/mensagens.js',
  'javascript/metas.js',
  'javascript/notificacoes-regras.js',
  'javascript/notificacoes.js',
  'javascript/orcamento-regras.js',
  'javascript/orcamento.js',
  'javascript/metas-regras.js',
  'javascript/rotas.js',
  'javascript/segurar.js',
  'javascript/sessao.js',
  'javascript/supabase.js',
  'javascript/transacoes.js',
  'javascript/transacoes-regras.js',
  'manifest.webmanifest',
  'icones/icone-192.png',
  'icones/icone-512.png',
  'icones/bancos/banco-do-brasil.svg',
  'icones/bancos/bradesco.svg',
  'icones/bancos/btg-pactual.svg',
  'icones/bancos/c6-bank.svg',
  'icones/bancos/caixa.svg',
  'icones/bancos/inter.svg',
  'icones/bancos/itau.svg',
  'icones/bancos/mercado-pago.svg',
  'icones/bancos/nubank.svg',
  'icones/bancos/picpay.svg',
  'icones/bancos/santander.svg',
  'icones/bancos/xp.svg',
  ...BIBLIOTECAS, // "..." espalha a lista aqui dentro (como *lista no Python)
];

// "install": roda uma vez quando o navegador encontra este arquivo (ou uma versão nova dele).
self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CASCA)));
  self.skipWaiting(); // ativa já, sem esperar fechar todas as abas
});

// "activate": apaga as cópias de versões antigas.
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// "fetch": roda a cada arquivo que o app pede.
self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  // Só leitura (GET) de arquivos do próprio site ou das bibliotecas. O resto segue normal, sem cache.
  const doSite = new URL(pedido.url).origin === self.location.origin;
  if (pedido.method !== 'GET' || !(doSite || BIBLIOTECAS.includes(pedido.url))) return;

  evento.respondWith(
    // cache: 'no-cache' faz o navegador conferir com o servidor se há versão nova,
    // em vez de usar a cópia de até 10 minutos que o GitHub Pages permite guardar.
    // (Usamos pedido.url porque o pedido de abrir a página não pode ser copiado com opções novas.)
    (doSite ? fetch(pedido.url, { cache: 'no-cache' }) : fetch(pedido))
      .then((resposta) => {
        // Rede respondeu: guarda uma cópia atualizada e entrega a resposta.
        const copia = resposta.clone();
        if (resposta.ok) caches.open(CACHE).then((cache) => cache.put(pedido, copia));
        return resposta;
      })
      // Sem rede: usa a cópia. "ignoreSearch" ignora o que vem depois do "?" na URL.
      .catch(() => caches.match(pedido, { ignoreSearch: true })),
  );
});

// "push": chegou um aviso do robô. O conteúdo vem cifrado e o navegador já o abre aqui como JSON
// ({ titulo, texto, url }). Mostrar a notificação é obrigatório (userVisibleOnly): sem isso o Android
// mostraria um aviso genérico "o app foi atualizado em segundo plano".
self.addEventListener('push', (evento) => {
  let aviso = {};
  try { aviso = evento.data ? evento.data.json() : {}; } catch { aviso = {}; }
  evento.waitUntil(self.registration.showNotification(aviso.titulo || 'Finanças', {
    body: aviso.texto || '',
    icon: 'icones/icone-192.png',
    badge: 'icones/icone-192.png',
    data: { url: aviso.url || '' },
  }));
});

// "notificationclick": tocou no aviso → abre o app (ou traz a aba já aberta) na tela do aviso.
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  // só aceita destino interno ("#contas"): o conteúdo vem do nosso robô, mas nunca abre endereço de fora
  const destino = evento.notification.data?.url;
  const alvo = new URL(typeof destino === 'string' && destino.startsWith('#') ? destino : './', self.registration.scope).href;
  evento.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
    const aberta = janelas.find((j) => j.url.startsWith(self.registration.scope));
    return aberta
      ? aberta.focus().then((j) => j.navigate(alvo)).catch(() => self.clients.openWindow(alvo))
      : self.clients.openWindow(alvo);
  }));
});
