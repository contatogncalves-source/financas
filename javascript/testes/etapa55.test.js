// Testes da etapa 55: meta ligada a um CDB (o valor do CDB entra no guardado da meta).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comInvestimento, mesesAte, ordenarMetas } from '../metas-regras.js';

const meta = (extra = {}) => ({
  id: 'm1', valor: 1200000, prazo: '2027-06-30', guardado: 540000, falta: 660000,
  situacao: 'aberta', por_mes: 0, concluida_em: null, ...extra,
});

test('meses até o prazo contam o mês de hoje e o do prazo', () => {
  assert.equal(mesesAte('2026-12-20', '2026-12-05'), 1);
  assert.equal(mesesAte('2027-02-01', '2026-12-05'), 3);
  assert.equal(mesesAte('2026-11-01', '2026-12-05'), 0);
});

test('o CDB soma no guardado, diminui o que falta e recalcula o por mês', () => {
  const r = comInvestimento(meta(), 302000, '2026-12-05');
  assert.equal(r.guardado, 842000);
  assert.equal(r.guardadoAMao, 540000);
  assert.equal(r.investido, 302000);
  assert.equal(r.falta, 358000);
  assert.equal(r.por_mes, Math.ceil(358000 / 7)); // dez/2026 a jun/2027 = 7 meses
  assert.equal(r.situacao, 'aberta');
});

test('com o CDB a meta já pode estar cumprida (concluída, sem falta nem por mês)', () => {
  const r = comInvestimento(meta(), 700000, '2026-12-05');
  assert.equal(r.situacao, 'concluida');
  assert.equal(r.falta, 0);
  assert.equal(r.por_mes, null);
});

test('meta atrasada e sem CDB continua atrasada; sem investimento nada muda além dos campos novos', () => {
  const r = comInvestimento(meta({ situacao: 'atrasada', prazo: '2026-01-01' }), 0, '2026-12-05');
  assert.equal(r.situacao, 'atrasada');
  assert.equal(r.guardado, 540000);
  assert.equal(r.investido, 0);
});

test('ordenar não quebra com meta concluída pelo CDB (sem data de conclusão)', () => {
  const lista = ordenarMetas([
    { situacao: 'concluida', concluida_em: null, prazo: '2027-01-01' },
    { situacao: 'concluida', concluida_em: '2026-11-01T10:00:00Z', prazo: '2027-01-01' },
    { situacao: 'aberta', prazo: '2027-02-01' },
  ]);
  assert.equal(lista[0].situacao, 'aberta');
});
