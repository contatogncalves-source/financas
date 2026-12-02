// Testes de faturas-regras.js: a situação de cada fatura (paga, aberta, futura, fechada, vencida)
// e qual fatura mostrar primeiro quando o Gustavo abre um cartão.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { situacoesDasFaturas, faturaParaMostrar, dividirPagamento, mesDaFaturaAtual } from '../faturas-regras.js';

// Atalho para montar uma fatura de teste (datas em texto 'AAAA-MM-DD', valores em centavos).
const f = (fatura, fechamento, vencimento, total, pago = 0) => ({ fatura, fechamento, vencimento, total, pago });

test('situações em volta de hoje', () => {
  const lista = situacoesDasFaturas([
    f('2027-01-01', '2027-01-05', '2027-01-12', 9000),
    f('2026-10-01', '2026-10-05', '2026-10-12', 5000, 5000),
    f('2026-11-01', '2026-11-05', '2026-11-12', 7000, 2000),
    f('2026-12-01', '2026-12-05', '2026-12-12', 8000),
  ], '2026-11-29');
  assert.deepEqual(lista.map((x) => x.situacao), ['paga', 'vencida', 'aberta', 'futura']);
  assert.equal(lista[1].restante, 5000);
  assert.equal(faturaParaMostrar(lista), 2);
});
test('fechada antes do vencimento; o dia do fechamento ainda é aberta', () => {
  assert.equal(situacoesDasFaturas([f('2026-11-01', '2026-11-25', '2026-12-02', 100)], '2026-11-29')[0].situacao, 'fechada');
  assert.equal(situacoesDasFaturas([f('2026-11-01', '2026-11-29', '2026-12-06', 100)], '2026-11-29')[0].situacao, 'aberta');
});
test('pagar a mais ou estorno maior deixam paga, com restante negativo', () => {
  const [x] = situacoesDasFaturas([f('2026-10-01', '2026-10-05', '2026-10-12', 5000, 6000)], '2026-11-29');
  assert.deepEqual([x.situacao, x.restante], ['paga', -1000]);
  assert.equal(situacoesDasFaturas([f('2026-12-01', '2026-12-05', '2026-12-12', -300)], '2026-11-29')[0].situacao, 'paga');
});
test('sem aberta mostra a última não paga; vazia = -1', () => {
  const lista = situacoesDasFaturas([f('2026-09-01', '2026-09-05', '2026-09-12', 100),
    f('2026-10-01', '2026-10-05', '2026-10-12', 100, 100)], '2026-11-29');
  assert.equal(faturaParaMostrar(lista), 0);
  assert.equal(faturaParaMostrar([]), -1);
});
test('fatura aberta já paga: a seguinte continua futura', () => {
  const lista = situacoesDasFaturas([f('2026-12-01', '2026-12-05', '2026-12-12', 5000, 5000),
    f('2027-01-01', '2027-01-05', '2027-01-12', 3000)], '2026-11-29');
  assert.deepEqual(lista.map((x) => x.situacao), ['paga', 'futura']);
});

// Pagamento a mais: o que falta vai para a fatura paga e o excedente abate a fatura seguinte.
test('pagar até o que falta: uma linha só', () => {
  assert.deepEqual(dividirPagamento(10000, 10000, '2026-12-01'), [{ fatura: '2026-12-01', valor: 10000 }]);
  assert.deepEqual(dividirPagamento(4000, 10000, '2026-12-01'), [{ fatura: '2026-12-01', valor: 4000 }]);
});

test('pagar a mais: duas linhas que somam o digitado, o excedente na fatura seguinte', () => {
  const linhas = dividirPagamento(15000, 10000, '2026-11-01');
  assert.deepEqual(linhas, [{ fatura: '2026-11-01', valor: 10000 }, { fatura: '2026-12-01', valor: 5000 }]);
  assert.equal(linhas.reduce((soma, l) => soma + l.valor, 0), 15000);
});

test('o excedente de dezembro vai para janeiro do ano seguinte', () => {
  assert.equal(dividirPagamento(150, 100, '2026-12-01')[1].fatura, '2027-01-01');
});

test('sem nada a pagar (restante zero ou negativo): a linha única leva o valor todo', () => {
  assert.deepEqual(dividirPagamento(5000, 0, '2026-12-01'), [{ fatura: '2026-12-01', valor: 5000 }]);
  assert.deepEqual(dividirPagamento(5000, -300, '2026-12-01'), [{ fatura: '2026-12-01', valor: 5000 }]);
});

// Modo "Por fatura" em Transações: ao escolher um cartão, qual mês de fatura mostrar primeiro.
test('abre na fatura aberta do cartão', () => {
  const faturas = [
    f('2026-11-01', '2026-11-11', '2026-11-17', 57216, 57216),   // paga
    f('2026-12-01', '2026-12-11', '2026-12-17', 98978),          // aberta (hoje 01/12)
    f('2027-01-01', '2027-01-11', '2027-01-17', 57216),          // futura
  ];
  assert.equal(mesDaFaturaAtual(faturas, '2026-12-01', '2026-12'), '2026-12');
});

test('sem fatura aberta: a última vencida ou fechada', () => {
  const faturas = [
    f('2026-09-01', '2026-09-11', '2026-09-17', 1000),
    f('2026-10-01', '2026-10-11', '2026-10-17', 2000),
    f('2026-11-01', '2026-11-11', '2026-11-17', 3000, 3000),
  ];
  assert.equal(mesDaFaturaAtual(faturas, '2026-12-01', '2026-12'), '2026-10');
});

test('tudo pago: a última fatura da lista', () => {
  const faturas = [
    f('2026-10-01', '2026-10-11', '2026-10-17', 1000, 1000),
    f('2026-11-01', '2026-11-11', '2026-11-17', 2000, 2000),
  ];
  assert.equal(mesDaFaturaAtual(faturas, '2026-12-01', '2026-12'), '2026-11');
});

test('cartão sem nenhuma fatura: o mês de hoje', () => {
  assert.equal(mesDaFaturaAtual([], '2026-12-01', '2026-12'), '2026-12');
});
