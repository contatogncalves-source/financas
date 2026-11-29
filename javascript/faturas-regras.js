// faturas-regras.js — a situação de cada fatura de um cartão e qual mostrar primeiro.
//
// Por quê separado da tela: são regras puras, testadas no Node (npm test). Os valores (total,
// pago, datas de fechamento e vencimento) já vêm calculados pela visão "faturas" do banco
// (sql/03_faturas.sql); aqui só decidimos a etiqueta: Paga, Aberta, Futura, Fechada ou Vencida.
//
// Datas chegam como texto 'AAAA-MM-DD'. Nesse formato, comparar textos ('2026-11-05' < '2026-12-01')
// dá a mesma resposta que comparar datas, então não precisamos de Date aqui.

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
