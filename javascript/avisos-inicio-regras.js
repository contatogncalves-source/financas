// avisos-inicio-regras.js — as frases curtas que giram no topo do Início ("Fatura do Itaú vence em 5 dias").
//
// Por quê separado da tela: são regras puras, testadas no Node. Aqui só viram texto dados que o Início já
// carregou (faturas dos cartões e linhas do orçamento); nada novo é pedido ao banco.

import { situacoesDasFaturas, pagamentoUrgente, diasAte } from './faturas-regras.js';

const dias = (n) => (n === 1 ? '1 dia' : `${n} dias`);

// cartoes = [{ id, descricao }]; faturas = linhas da visão "faturas"; hoje = 'AAAA-MM-DD'.
// Uma frase por cartão que tenha fatura vencida ou vencendo em até 3 dias.
export function avisosDeFaturas(cartoes, faturas, hoje) {
  const frases = [];
  for (const c of cartoes) {
    const urgente = situacoesDasFaturas(faturas.filter((f) => f.cartao_id === c.id), hoje)
      .find((f) => pagamentoUrgente(f, hoje));
    if (!urgente) continue;
    const d = diasAte(urgente.vencimento, hoje);
    const quando = d < 0 ? `venceu há ${dias(-d)}` : d === 0 ? 'vence hoje' : d === 1 ? 'vence amanhã' : `vence em ${dias(d)}`;
    frases.push(`Fatura do ${c.descricao} ${quando}`);
  }
  return frases;
}

// linhas = o que linhasDoOrcamento devolve (já da mais usada para a menos usada). As 2 primeiras em
// atenção (80% ou mais) ou estouradas.
export function avisosDoOrcamento(linhas) {
  return linhas.filter((l) => l.situacao !== 'ok').slice(0, 2)
    .map((l) => (l.situacao === 'estourou' ? `${l.categoria} passou do limite` : `${l.categoria}: ${l.percentual}% do orçamento`));
}
