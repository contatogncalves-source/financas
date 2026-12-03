// contagem.js — faz um número "contar" até o valor final (saldo, totais do mês no Início).
//
// Por quê: quando o número chega do banco, em vez de pular de "…" para o valor, ele sobe em cerca
// de 1 segundo, rápido no começo e suave no fim. Só dá vida à tela: o valor mostrado no fim é
// sempre exatamente o que o banco mandou.
// Quem usa "reduzir movimento" no celular (acessibilidade) vê o valor final direto, sem animação.
//
// Valores em centavos. A conta de "quanto já subiu" (valorDaContagem) é pura e testada no Node;
// animarNumero é a parte que mexe na página.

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
  const de = Number(el.dataset.valor ?? 0);              // o último valor mostrado neste elemento
  el.dataset.valor = alvo;
  if (de === alvo || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = formatar(alvo);
    return;
  }
  const inicio = performance.now();
  const passo = (agora) => {
    const t = agora - inicio;
    el.textContent = formatar(valorDaContagem(de, alvo, t, DURACAO));
    if (t < DURACAO) el._contagem = requestAnimationFrame(passo);
  };
  el._contagem = requestAnimationFrame(passo);
}
