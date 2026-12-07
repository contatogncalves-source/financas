// Testes da etapa 58: assinaturas previstas dentro da fatura do cartão (ainda não lançadas, fora do total).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { faturaDaCobranca, previstasDaFatura } from '../faturas-regras.js';

const spotify = (extra = {}) => ({
  id: 's1', titulo: 'Spotify', ativa: true, ultimo_ciclo: 0, inicio: '2026-11-10T12:00:00-03:00', ...extra,
});
const HOJE = '2026-12-07T12:00:00-03:00';

test('cobrança até o dia do fechamento entra na fatura do mês; depois dele, na do mês seguinte', () => {
  assert.equal(faturaDaCobranca('2026-12-19T23:00:00-03:00', 19), '2026-12-01');
  assert.equal(faturaDaCobranca('2026-12-20T09:00:00-03:00', 19), '2027-01-01');
  assert.equal(faturaDaCobranca('2026-12-10T12:00:00-03:00', 19), '2026-12-01');
  assert.equal(faturaDaCobranca('2026-02-28T12:00:00-03:00', 31), '2026-02-01'); // fechamento 31 em fevereiro = dia 28
});

test('cobrança do dia 10 (fechamento 19) aparece prevista na fatura de dezembro', () => {
  const r = previstasDaFatura([spotify()], '2026-12-01', 19, HOJE);
  assert.equal(r.length, 1);
  assert.equal(r[0].assinatura.titulo, 'Spotify');
  assert.equal(r[0].data_hora, '2026-12-10T12:00:00-03:00');
});

test('não repete o que já foi lançado, nem aparece na fatura errada', () => {
  assert.equal(previstasDaFatura([spotify({ ultimo_ciclo: 1 })], '2026-12-01', 19, HOJE).length, 0); // dez já cobrado
  assert.equal(previstasDaFatura([spotify()], '2026-11-01', 19, HOJE).length, 0);                    // fatura de novembro: nada no futuro
  assert.equal(previstasDaFatura([spotify()], '2027-01-01', 19, HOJE)[0].data_hora, '2027-01-10T12:00:00-03:00'); // cada fatura mostra a sua
});

test('cobrança depois do fechamento é prevista na fatura seguinte; desativada não aparece', () => {
  const dia25 = spotify({ inicio: '2026-11-25T12:00:00-03:00' });
  assert.equal(previstasDaFatura([dia25], '2026-12-01', 19, HOJE).length, 0);
  assert.equal(previstasDaFatura([dia25], '2027-01-01', 19, HOJE).length, 1);
  assert.equal(previstasDaFatura([spotify({ ativa: false })], '2026-12-01', 19, HOJE).length, 0);
});
