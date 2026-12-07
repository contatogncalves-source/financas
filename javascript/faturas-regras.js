// faturas-regras.js — a situação de cada fatura de um cartão e qual mostrar primeiro.
//
// Por quê separado da tela: são regras puras, testadas no Node (npm test). Os valores (total,
// pago, datas de fechamento e vencimento) já vêm calculados pela visão "faturas" do banco
// (sql/03_faturas.sql); aqui só decidimos a etiqueta: Paga, Aberta, Futura, Fechada ou Vencida.
//
// Datas chegam como texto 'AAAA-MM-DD'. Nesse formato, comparar textos ('2026-11-05' < '2026-12-01')
// dá a mesma resposta que comparar datas, então não precisamos de Date aqui.

import { mesVizinho, ultimoDiaDoMes } from './inicio-regras.js';
import { cobrancasDoMes } from './assinaturas-regras.js';
import { deDataHora } from './datas.js';

// faturas: [{ fatura, fechamento, vencimento, total, pago }]; hoje: 'AAAA-MM-DD'.
// Devolve uma cópia em ordem de fatura, com "restante" e "situacao" em cada uma.
export function situacoesDasFaturas(faturas, hoje) {
  // [...lista] copia; sort com localeCompare ordena os textos de data do mais antigo ao mais novo
  const ordenadas = [...faturas].sort((a, b) => a.fatura.localeCompare(b.fatura));
  let jaTemAberta = false;
  return ordenadas.map((f) => {
    const restante = f.total - f.pago;
    // A primeira ainda não fechada é a do mês corrente; as seguintes são futuras.
    // Ela conta como "a do mês" mesmo se já foi paga antes de fechar (senão a seguinte viraria "aberta").
    const doMes = f.fechamento >= hoje && !jaTemAberta;
    if (f.fechamento >= hoje) jaTemAberta = true;
    let situacao;
    if (restante <= 0) situacao = 'paga';
    else if (f.fechamento >= hoje) situacao = doMes ? 'aberta' : 'futura';
    else situacao = f.vencimento < hoje ? 'vencida' : 'fechada';
    // { ...f, x } = cópia do objeto com campos a mais (como dict(f, x=...) no Python)
    return { ...f, restante, situacao };
  });
}

// Índice da fatura que abre primeiro: a aberta; senão a última fechada/vencida; senão a última.
export function faturaParaMostrar(lista) {
  const aberta = lista.findIndex((f) => f.situacao === 'aberta');
  if (aberta !== -1) return aberta;
  // findLastIndex = findIndex procurando de trás para frente
  const naoPaga = lista.findLastIndex((f) => f.situacao === 'vencida' || f.situacao === 'fechada');
  if (naoPaga !== -1) return naoPaga;
  return lista.length - 1; // lista vazia dá -1
}

// Pagamento a mais: o que falta vai para a fatura paga e o excedente abate a fatura seguinte.
// valor e restante em centavos; fatura = 'AAAA-MM-01'. Devolve as linhas a gravar em pagamentos_fatura
// ([{ fatura, valor }]); a tela grava todas num pedido só (tudo ou nada), com a mesma conta e data.
export function dividirPagamento(valor, restante, fatura) {
  if (restante <= 0 || valor <= restante) return [{ fatura, valor }];
  const seguinte = `${mesVizinho(fatura.slice(0, 7), 1)}-01`;
  return [{ fatura, valor: restante }, { fatura: seguinte, valor: valor - restante }];
}

// Modo "Por fatura" em Transações: ao escolher um cartão, qual mês de fatura mostrar primeiro.
// É a mesma escolha da tela da fatura (a aberta; senão a última fechada ou vencida; senão a última).
// faturasDoCartao = linhas da visão "faturas"; hoje = 'AAAA-MM-DD'; mesDeHoje = 'AAAA-MM'.
// Cartão sem nenhuma fatura: o mês de hoje. Devolve 'AAAA-MM'.
export function mesDaFaturaAtual(faturasDoCartao, hoje, mesDeHoje) {
  const lista = situacoesDasFaturas(faturasDoCartao, hoje);
  const i = faturaParaMostrar(lista); // lista vazia dá -1
  return i === -1 ? mesDeHoje : lista[i].fatura.slice(0, 7);
}

// A fatura pede pagamento com urgência? (o botão "Pagar fatura" pulsa): vencida e não paga, ou fechada
// e vencendo em até 3 dias (hoje incluído). Aberta, futura e paga nunca pulsam. Datas 'AAAA-MM-DD'.
// `f` vem de situacoesDasFaturas (tem situacao e vencimento).
// Dias de `hoje` até `vencimento` (datas 'AAAA-MM-DD'): 0 = hoje, 1 = amanhã, negativo = já passou.
export function diasAte(vencimento, hoje) {
  const dia = (texto) => Date.UTC(...texto.split('-').map((n, i) => (i === 1 ? n - 1 : Number(n))));
  return Math.round((dia(vencimento) - dia(hoje)) / 86400000); // UTC: sem horário de verão atrapalhando
}

export function pagamentoUrgente(f, hoje) {
  if (f.situacao === 'vencida') return true;
  if (f.situacao !== 'fechada') return false;
  const dias = diasAte(f.vencimento, hoje);
  return dias >= 0 && dias <= 3;
}

// Em qual fatura (1º dia do mês em que fecha) cai uma cobrança. Mesma regra do banco (fatura_da_compra):
// até o dia do fechamento (no mês curto, o último dia do mês) entra neste mês; depois, no seguinte.
export function faturaDaCobranca(dataHora, diaFechamento) {
  const dia = deDataHora(dataHora).data; // 'AAAA-MM-DD' no fuso de São Paulo
  const mes = dia.slice(0, 7);
  const limite = Math.min(diaFechamento, Number(ultimoDiaDoMes(mes).slice(8)));
  return `${dia <= `${mes}-${String(limite).padStart(2, '0')}` ? mes : mesVizinho(mes, 1)}-01`;
}

// As assinaturas ativas do cartão que ainda vão cobrar dentro desta fatura (fatura = 'AAAA-MM-01').
// Servem só para mostrar o que vem por aí: o banco cria a cobrança de verdade no dia dela.
export function previstasDaFatura(assinaturas, fatura, diaFechamento, agoraIso) {
  const mes = fatura.slice(0, 7);
  // a fatura reúne o fim do mês anterior e o começo deste (fechamento no meio do mês)
  return [mesVizinho(mes, -1), mes]
    .flatMap((m) => cobrancasDoMes(assinaturas, m, agoraIso))
    .filter((c) => faturaDaCobranca(c.data_hora, diaFechamento) === fatura)
    .sort((a, b) => a.data_hora.localeCompare(b.data_hora));
}
