// Testes de graficos-regras.js: os números por trás do gráfico de gasto por dia (Transações)
// e da linha do saldo no mês (Início).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gastoPorDia, totalDoDia, pontosDoSaldo } from '../graficos-regras.js';

// instante em Brasília: '2026-12-27' às 17:39
const em = (dia, hora = '17:39') => `${dia}T${hora}:00-03:00`;
const saida = (dia, valor, extra = {}) => ({ tipo: 'saida', valor, data_hora: em(dia), ...extra });
const entrada = (dia, valor) => ({ tipo: 'entrada', valor, data_hora: em(dia) });

test('gasto por dia: um valor por dia do mês, só saídas, e a virada do dia é em Brasília', () => {
  const r = gastoPorDia([
    saida('2026-12-01', 1000), saida('2026-12-01', 500), entrada('2026-12-01', 99999),
    saida('2026-12-31', 700), saida('2026-11-30', 123), // outro mês: ignorado
    { tipo: 'saida', valor: 50, data_hora: '2026-12-10T02:30:00+00:00' }, // 23:30 do dia 9 em Brasília
  ], '2026-12');
  assert.equal(r.length, 31);
  assert.equal(r[0], 1500);
  assert.equal(r[8], 50);
  assert.equal(r[9], 0);
  assert.equal(r[30], 700);
});

test('gasto por dia: assinatura futura não entra, e fevereiro tem 28 ou 29 dias', () => {
  assert.equal(gastoPorDia([saida('2026-12-20', 11600, { futura: true })], '2026-12')[19], 0);
  assert.equal(gastoPorDia([], '2027-02').length, 28);
  assert.equal(gastoPorDia([], '2028-02').length, 29);
});

test('total do dia: entradas menos saídas, sem as futuras', () => {
  assert.equal(totalDoDia([entrada('2026-12-14', 800000), saida('2026-12-14', 11416)]), 788584);
  assert.equal(totalDoDia([saida('2026-12-27', 57216)]), -57216);
  assert.equal(totalDoDia([saida('2026-12-20', 11600, { futura: true })]), 0);
});

test('linha do saldo: separa o passado (real) do futuro (previsto) e inclui hoje nos dois', () => {
  const serie = [10, 20, 15, 30].map((saldo, i) => ({ dia: `2026-12-0${i + 1}`, saldo }));
  const r = pontosDoSaldo(serie, '2026-12-02', 300, 100);
  assert.equal(r.passado.length, 2); // dias 1 e 2
  assert.equal(r.futuro.length, 3);  // dias 2, 3 e 4 (o ponto de hoje liga as duas partes)
  assert.deepEqual(r.passado[1], r.futuro[0]);
  assert.equal(r.passado[0][0], 0);
  assert.equal(r.futuro[2][0], 300);
});

test('linha do saldo: o maior saldo fica em cima e o menor embaixo (com uma margem)', () => {
  const serie = [{ dia: '2026-12-01', saldo: 0 }, { dia: '2026-12-02', saldo: 100 }];
  const r = pontosDoSaldo(serie, '2026-12-02', 100, 50);
  assert.ok(r.passado[1][1] < r.passado[0][1]);   // y menor = mais alto
  assert.ok(r.passado[1][1] >= 0 && r.passado[0][1] <= 50);
});

test('linha do saldo: saldo constante vira uma reta no meio, e série vazia não quebra', () => {
  const serie = [{ dia: '2026-12-01', saldo: 5 }, { dia: '2026-12-02', saldo: 5 }];
  const r = pontosDoSaldo(serie, '2026-12-02', 100, 40);
  assert.equal(r.passado[0][1], 20);
  assert.deepEqual(pontosDoSaldo([], '2026-12-02', 100, 40), { passado: [], futuro: [] });
});

test('linha do saldo: hoje antes do mês (mês futuro) é tudo previsto; depois do mês, tudo real', () => {
  const serie = [{ dia: '2027-01-01', saldo: 1 }, { dia: '2027-01-02', saldo: 2 }];
  const futuro = pontosDoSaldo(serie, '2026-12-14', 100, 40);
  assert.equal(futuro.passado.length, 0);
  assert.equal(futuro.futuro.length, 2);
  const passado = pontosDoSaldo(serie, '2027-02-01', 100, 40);
  assert.equal(passado.passado.length, 2);
  assert.equal(passado.futuro.length, 0);
});
