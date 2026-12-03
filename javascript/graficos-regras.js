// graficos-regras.js — os números por trás de dois gráficos: gasto por dia (Transações) e a linha do
// saldo no mês (Início).
//
// Por quê separado da tela: são contas sem navegador nem banco, testadas no Node (npm test).
// Valores em centavos. Mês 'AAAA-MM', dia 'AAAA-MM-DD'. O dia de uma transação é o de Brasília
// (23:30 do dia 9 não pode virar dia 10), por isso usamos deDataHora (datas.js).

import { deDataHora } from './datas.js';

// Uma transação "futura" é uma cobrança de assinatura que ainda vai acontecer (transacoes.js):
// aparece na lista, mas não conta como dinheiro gasto.
const conta = (t) => !t.futura;

// Para cada dia do mês, quanto SAIU. Devolve uma lista com um valor por dia (dia 1 na posição 0).
export function gastoPorDia(transacoes, mes) {
  const [ano, m] = mes.split('-').map(Number);
  const dias = new Array(new Date(Date.UTC(ano, m, 0)).getUTCDate()).fill(0); // dia 0 do mês seguinte = último deste
  for (const t of transacoes) {
    if (t.tipo !== 'saida' || !conta(t)) continue;
    const { data } = deDataHora(t.data_hora);
    if (data.slice(0, 7) === mes) dias[Number(data.slice(8)) - 1] += t.valor;
  }
  return dias;
}

// O resultado de um dia: entradas menos saídas (as futuras ficam de fora).
export function totalDoDia(transacoes) {
  return transacoes.filter(conta).reduce((soma, t) => soma + (t.tipo === 'entrada' ? t.valor : -t.valor), 0);
}

// A linha do saldo: serie = [{ dia, saldo }] do mês inteiro; hoje = 'AAAA-MM-DD'.
// Devolve { passado, futuro }: listas de pontos [x, y] numa área largura × altura. O passado é o saldo
// real (até hoje) e o futuro é o previsto (de hoje em diante); hoje entra nas duas, para a linha não ter
// buraco. Maior saldo em cima, menor embaixo, com uma margem de 10%; saldo constante vira reta no meio.
export function pontosDoSaldo(serie, hoje, largura, altura) {
  if (serie.length === 0) return { passado: [], futuro: [] };
  const saldos = serie.map((p) => p.saldo);
  const menor = Math.min(...saldos);
  const maior = Math.max(...saldos);
  const margem = altura * 0.1;
  const pontos = serie.map((p, i) => [
    serie.length === 1 ? 0 : (i / (serie.length - 1)) * largura,
    maior === menor ? altura / 2 : margem + (1 - (p.saldo - menor) / (maior - menor)) * (altura - 2 * margem),
  ]);
  return {
    passado: pontos.filter((_, i) => serie[i].dia <= hoje),
    futuro: pontos.filter((_, i) => serie[i].dia >= hoje),
  };
}
