// esqueleto.js — "esqueleto de carregamento": linhas cinza pulsando no lugar do texto "Carregando…".
//
// Por quê: enquanto a lista não chega do banco, a tela mostra o formato do que vem (círculo, duas linhas de
// texto e um valor). Parece mais rápido e a tela não "pula" quando os dados chegam.
// A pulsação é feita só com CSS (estilo.css, seção "Esqueleto"); quem usa "reduzir movimento" vê as linhas paradas.
// Para leitor de tela, fica um "Carregando…" escondido (as linhas de enfeite não são lidas).
//
// Uso: area.replaceChildren(esqueleto(4)) troca o conteúdo; area.append(esqueleto(3)) acrescenta no fim.

import { elemento } from './formulario.js';

export function esqueleto(linhas = 4) {
  const lote = document.createDocumentFragment();
  lote.append(elemento('p', 'so-leitor-de-tela', 'Carregando…'));
  for (let i = 0; i < linhas; i++) {
    const linha = elemento('div', 'esqueleto');
    linha.setAttribute('aria-hidden', 'true');
    const textos = elemento('span', 'esq-linhas');
    textos.append(elemento('span', 'esq-barra'), elemento('span', 'esq-barra'));
    linha.append(elemento('span', 'esq-circulo'), textos, elemento('span', 'esq-valor'));
    lote.append(linha);
  }
  return lote;
}

// Carregador em ondas: 8 quadradinhos que acendem em sequência, com um texto ao lado (estilo.css, "Carregador em ondas").
export function carregadorEmOndas(texto) {
  const caixa = elemento('div', 'ondas');
  caixa.setAttribute('role', 'status');
  const grade = elemento('span', 'ondas-grade');
  grade.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 8; i++) { const q = elemento('i'); q.style.setProperty('--i', i); grade.append(q); }
  caixa.append(grade, elemento('span', '', texto));
  return caixa;
}
