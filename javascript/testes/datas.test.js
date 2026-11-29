// Testes de javascript/datas.js.
// Por quê: o banco guarda data e hora no horário mundial (UTC). Uma compra às 23:30 de 30/11
// em São Paulo já é 02:30 de 01/12 no UTC. Sem cuidado, ela apareceria no mês errado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { intervaloDoMes, intervaloDoDia, paraDataHora, deDataHora } from '../datas.js';

test('intervalo do mês, inclusive dezembro', () => {
  assert.deepEqual(intervaloDoMes('2026-11'), { inicio: '2026-11-01T00:00:00-03:00', fim: '2026-12-01T00:00:00-03:00' });
  assert.deepEqual(intervaloDoMes('2026-12'), { inicio: '2026-12-01T00:00:00-03:00', fim: '2027-01-01T00:00:00-03:00' });
});
test('intervalo do dia, inclusive último dia do mês e do ano', () => {
  assert.deepEqual(intervaloDoDia('2026-11-30'), { inicio: '2026-11-30T00:00:00-03:00', fim: '2026-12-01T00:00:00-03:00' });
  assert.deepEqual(intervaloDoDia('2026-12-31'), { inicio: '2026-12-31T00:00:00-03:00', fim: '2027-01-01T00:00:00-03:00' });
  assert.deepEqual(intervaloDoDia('2028-02-28'), { inicio: '2028-02-28T00:00:00-03:00', fim: '2028-02-29T00:00:00-03:00' });
});
test('monta data_hora no fuso de São Paulo', () => {
  assert.equal(paraDataHora('2026-11-30', '23:30'), '2026-11-30T23:30:00-03:00');
});
test('23:30 de 30/11 em São Paulo continua sendo 30/11 (no UTC já é 01/12)', () => {
  assert.deepEqual(deDataHora('2026-12-01T02:30:00+00:00'), { data: '2026-11-30', hora: '23:30', mes: '2026-11' });
});
test('ida e volta', () => {
  assert.deepEqual(deDataHora(paraDataHora('2027-01-01', '00:05')), { data: '2027-01-01', hora: '00:05', mes: '2027-01' });
});
test('datas da época do horário de verão (antes de 2019) não mudam de dia nem de hora', () => {
  assert.deepEqual(deDataHora(paraDataHora('2018-01-31', '23:30')), { data: '2018-01-31', hora: '23:30', mes: '2018-01' });
});
