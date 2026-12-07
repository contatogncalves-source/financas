// valores-ocultos.js — quando "ocultar saldo" está ligado (o olho no Início), TODOS os valores em reais do
// app viram bolinhas (como o saldo), em qualquer aba: listas, cartões, faturas, metas, orçamento, investimentos e o gráfico.
//
// Como funciona: um observador procura textos com "R$ 1.234,56" na página e envolve cada valor num
// <span class="dinheiro">; o CSS (estilo.css, seção "Valores ocultos") troca os caracteres desses spans por bolinhas e os números animados
// ([data-texto]) quando o <body> tem a classe "valores-ocultos". O texto real continua lá, só escondido: ao
// desligar o olho, tudo volta na hora. A escolha fica guardada neste aparelho (localStorage).
// shortcut: leitor de tela ainda lê os valores borrados; upgrade se a privacidade com leitor de tela importar.

import { ehNegativo } from './dinheiro.js';

const CHAVE = 'saldoOculto';
// Sinal opcional, "R$" ou "US$" e o número (o ponto/vírgula final de uma frase não entra).
const DINHEIRO = /(?:[+−-]\s?)?(?:US|R)\$\s?\d(?:[\d.,]*\d)?/g;

// Divide o texto em pedaços [{ texto, dinheiro }]: os que são valores e os que são o resto.
export function partirDinheiro(texto) {
  const pedacos = [];
  let fim = 0;
  for (const achado of texto.matchAll(DINHEIRO)) {
    if (achado.index > fim) pedacos.push({ texto: texto.slice(fim, achado.index), dinheiro: false });
    pedacos.push({ texto: achado[0], dinheiro: true });
    fim = achado.index + achado[0].length;
  }
  if (fim < texto.length) pedacos.push({ texto: texto.slice(fim), dinheiro: false });
  return pedacos;
}

export function valoresOcultos() {
  try { return localStorage.getItem(CHAVE) === '1'; } catch { return false; }
}

export function definirValoresOcultos(oculto) {
  try { localStorage.setItem(CHAVE, oculto ? '1' : '0'); } catch { /* sem armazenamento: só não lembra */ }
  document.body.classList.toggle('valores-ocultos', oculto);
}

// Fora do que envolvemos: campos de digitação, o que já é borrado por inteiro e a faixa de cotações (preço de
// ativo não é dinheiro seu).
const PULAR = 'script, style, input, textarea, select, option, canvas, .dinheiro, [data-texto], .faixa-cotacoes, .indicadores';

function envolver(no) {
  if (no.nodeType === 3) {
    if (!no.parentElement || no.parentElement.closest(PULAR) || !DINHEIRO.test(no.data)) { DINHEIRO.lastIndex = 0; return; }
    DINHEIRO.lastIndex = 0;
    const lote = document.createDocumentFragment();
    for (const { texto, dinheiro } of partirDinheiro(no.data)) {
      if (!dinheiro) { lote.append(texto); continue; }
      const span = document.createElement('span');
      span.className = ehNegativo(texto) ? 'dinheiro valor-neg' : 'dinheiro';
      span.textContent = texto;
      lote.append(span);
    }
    no.replaceWith(lote);
  } else if (no.nodeType === 1 && !no.matches(PULAR)) {
    const andador = document.createTreeWalker(no, NodeFilter.SHOW_TEXT);
    const textos = [];
    while (andador.nextNode()) textos.push(andador.currentNode);
    textos.forEach(envolver);
  }
}

export function ligarValoresOcultos() {
  document.body.classList.toggle('valores-ocultos', valoresOcultos());
  envolver(document.body);
  new MutationObserver((mudancas) => {
    for (const m of mudancas) {
      if (m.type === 'characterData') envolver(m.target);
      else m.addedNodes.forEach(envolver);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
