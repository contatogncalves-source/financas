// Testes de assinaturas-regras.js: quais cobranças de assinatura ainda vão acontecer num mês.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cobrancasDoMes } from '../assinaturas-regras.js';

// inicio em 27/04/2026 10:00 (São Paulo); ultimo_ciclo = último ciclo já cobrado (-1 = nenhum)
const a = (extra = {}) => ({ id: 'a1', inicio: '2026-04-27T10:00:00-03:00', ativa: true, ultimo_ciclo: 7, ...extra });
const AGORA = '2026-12-01T12:00:00-03:00'; // ciclo 8 = 27/12

test('mês normal: devolve a cobrança do dia do início, mesma hora', () => {
  const r = cobrancasDoMes([a()], '2026-12', AGORA);
  assert.equal(r.length, 1);
  assert.equal(r[0].data_hora, '2026-12-27T10:00:00-03:00');
  assert.equal(r[0].assinatura.id, 'a1');
});
test('mês distante também tem cobrança', () => {
  assert.equal(cobrancasDoMes([a()], '2027-03', AGORA)[0].data_hora, '2027-03-27T10:00:00-03:00');
});
test('dia 31 cai no último dia do mês', () => {
  const x = a({ inicio: '2026-01-31T09:30:00-03:00', ultimo_ciclo: 0 });
  assert.equal(cobrancasDoMes([x], '2027-02', AGORA)[0].data_hora, '2027-02-28T09:30:00-03:00');
  assert.equal(cobrancasDoMes([x], '2027-04', AGORA)[0].data_hora, '2027-04-30T09:30:00-03:00');
});
test('ciclo já cobrado não aparece', () => {
  assert.equal(cobrancasDoMes([a({ ultimo_ciclo: 8 })], '2026-12', AGORA).length, 0);
});
test('já passou (e ainda não foi lançada) não aparece', () => {
  assert.equal(cobrancasDoMes([a({ ultimo_ciclo: 6 })], '2026-11', AGORA).length, 0);
});
test('inativa ou antes do início não aparece', () => {
  assert.equal(cobrancasDoMes([a({ ativa: false })], '2026-12', AGORA).length, 0);
  assert.equal(cobrancasDoMes([a()], '2026-03', AGORA).length, 0);
});
