// contagem.js — faz um número "contar" até o valor final (saldo, totais do mês no Início).
//
// Por quê: quando o número chega do banco, em vez de pular de "…" para o valor, ele sobe em cerca
// de 1 segundo, rápido no começo e suave no fim. Só dá vida à tela: o valor mostrado no fim é
// sempre exatamente o que o banco mandou.
// Quem usa "reduzir movimento" no celular (acessibilidade) vê o valor final direto, sem animação.
//
// Valores em centavos. A conta de "quanto já subiu" (valorDaContagem) é pura e testada no Node;
// animarNumero é a parte que mexe na página.

import { rolarTexto } from './rolo.js';
import { ehNegativo } from './dinheiro.js';

const DURACAO = 900; // milissegundos

// O valor mostrado t milissegundos depois do início, indo de "de" até "para".
// Curva de frenagem (ease-out cúbica): 1 − (1 − k)³ sobe rápido no começo e devagar no fim.
export function valorDaContagem(de, para, t, duracao) {
  if (duracao <= 0 || t >= duracao || de === para) return para;
  const k = Math.max(t, 0) / duracao;
  return Math.round(de + (para - de) * (1 - (1 - k) ** 3));
}

// Mostra "alvo" (centavos) dentro de "el", contando a partir do valor que ele já mostrava (ou de 0 na
// primeira vez). "formatar" transforma centavos no texto ("R$ 1.234,56").
export function animarNumero(el, alvo, formatar) {
  cancelAnimationFrame(el._contagem);                    // uma contagem nova cancela a anterior
  const jaMostrou = el.dataset.valor !== undefined;      // este elemento já mostrou um valor antes?
  const de = Number(el.dataset.valor ?? 0);              // o último valor mostrado neste elemento
  const textoAntes = el.dataset.texto;
  const texto = formatar(alvo);
  el.dataset.valor = alvo;
  el.dataset.texto = texto;
  el.classList.toggle('valor-neg', ehNegativo(texto)); // negativo fica vermelho
  if (de === alvo || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = texto;
    return;
  }
  // Já tinha um número e agora é outro (ex.: mudou a data do "Saldo em"): só os dígitos que mudam rolam,
  // em vez de contar tudo de novo. A contagem do zero fica para a primeira vez que o número aparece.
  if (jaMostrou) { rolarTexto(el, textoAntes, texto, alvo > de ? 'sobe' : 'desce'); return; }
  const inicio = performance.now();
  const passo = (agora) => {
    const t = agora - inicio;
    el.textContent = formatar(valorDaContagem(de, alvo, t, DURACAO));
    if (t < DURACAO) el._contagem = requestAnimationFrame(passo);
  };
  el._contagem = requestAnimationFrame(passo);
}
