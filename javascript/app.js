// app.js — liga as peças do app: troca de tela e o menu do botão do meio.
//
// Por quê: o index.html é só a casca. Este arquivo decide o que aparece dentro de
// <main id="tela"> e reage aos toques na navegação.
//
// "document.getElementById" pega um elemento do HTML pelo id — é a ponte entre o JS e a página.

import { telaDaRota } from './rotas.js';
import { NOME_EXIBIDO } from './config.js';

const tela = document.getElementById('tela');
const botaoMenu = document.getElementById('botao-menu');
const popup = document.getElementById('popup-areas');
const veu = document.getElementById('veu');

// Título de cada tela. Um "objeto" do JS funciona como um dicionário do Python.
const TITULOS = {
  inicio: 'Início',
  transacoes: 'Transações',
  contas: 'Contas e cartões',
  metas: 'Metas',
  investimentos: 'Investimentos',
  perfil: 'Perfil',
};

// Desenha a tela pedida e marca o item certo na navegação.
function mostrarTela(nome) {
  const aviso = nome === 'inicio'
    ? 'Saldo, cartões, fatura e últimas transações aparecem aqui nas próximas etapas.'
    : 'Esta área é construída numa próxima etapa.';

  // Crases (`...`) criam texto com ${variáveis} dentro — como as f-strings do Python.
  tela.innerHTML = `
    <h1 class="titulo-grande">${TITULOS[nome]}</h1>
    <div class="em-breve"><strong>Em breve</strong>${aviso}</div>`;

  // aria-current="page" diz ao leitor de tela (e ao CSS) qual é a tela atual.
  document.querySelectorAll('[data-tela]').forEach((link) => {
    if (link.dataset.tela === nome) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  document.title = `${TITULOS[nome]} · Finanças`;
  fecharMenu();
}

// --- Menu do botão do meio (só aparece no celular) ---

function abrirMenu() {
  popup.classList.add('aberto');
  veu.hidden = false;
  botaoMenu.setAttribute('aria-expanded', 'true');
  botaoMenu.setAttribute('aria-label', 'Fechar menu');
}

function fecharMenu() {
  popup.classList.remove('aberto');
  veu.hidden = true;
  botaoMenu.setAttribute('aria-expanded', 'false');
  botaoMenu.setAttribute('aria-label', 'Abrir menu');
}

botaoMenu.addEventListener('click', () => {
  if (popup.classList.contains('aberto')) fecharMenu();
  else abrirMenu();
});
veu.addEventListener('click', fecharMenu);
// Tocar na área que já está aberta não muda o "#", então fechamos o menu aqui também.
popup.addEventListener('click', (evento) => {
  if (evento.target.closest('a')) fecharMenu();
});
document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape') fecharMenu();
});

// --- Início ---

document.getElementById('ola').textContent = `Olá, ${NOME_EXIBIDO}`;

// "hashchange" dispara sempre que o "#" da URL muda (ex.: ao tocar num link da navegação).
window.addEventListener('hashchange', () => mostrarTela(telaDaRota(location.hash)));
mostrarTela(telaDaRota(location.hash));
