// frase-gira.js — uma linha no topo do Início que troca sozinha entre frases curtas (a cada 2,5 s).
//
// Por quê: avisos úteis (fatura vencendo, orçamento no limite) sem ocupar uma lista inteira. Para leitor de
// tela, todas as frases ficam num texto escondido (as linhas que giram são só visuais).
// Com "reduzir movimento", a troca acontece sem deslizar (o CSS desliga a transição).

import { elemento } from './formulario.js';

const ALTURA = 24;   // px de cada frase (igual no CSS)
const INTERVALO = 2500;

export function mostrarFrases(secao, frases) {
  clearInterval(secao._giro);
  secao.hidden = frases.length === 0;
  if (!frases.length) return;
  const trilho = elemento('div', 'frase-trilho');
  trilho.setAttribute('aria-hidden', 'true');
  // A primeira se repete no fim: ao chegar nela, volta ao começo sem o olho notar.
  for (const texto of frases.length > 1 ? [...frases, frases[0]] : frases) trilho.append(elemento('p', '', texto));
  secao.replaceChildren(elemento('p', 'so-leitor-de-tela', frases.join('. ')), trilho);
  if (frases.length < 2) return;
  let i = 0;
  secao._giro = setInterval(() => {
    if (!secao.isConnected) return clearInterval(secao._giro);
    i += 1;
    trilho.style.transform = `translateY(-${i * ALTURA}px)`;
    if (i === frases.length) {
      setTimeout(() => {
        trilho.style.transition = 'none';
        trilho.style.transform = 'none';
        i = 0;
        requestAnimationFrame(() => requestAnimationFrame(() => { trilho.style.transition = ''; }));
      }, 520);
    }
  }, INTERVALO);
}
