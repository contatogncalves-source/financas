// Testes de inicio-regras.js: virar o mês, achar o último dia, juntar categorias pequenas em "Outras"
// e saber quando um saldo inclui previsões.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mesVizinho, ultimoDiaDoMes, juntarOutras, temPrevisao } from '../inicio-regras.js';

test('mês vizinho vira o ano', () => {
  assert.equal(mesVizinho('2026-12', 1), '2027-01');
  assert.equal(mesVizinho('2027-01', -1), '2026-12');
  assert.equal(mesVizinho('2026-11', 0), '2026-11');
});

test('último dia do mês, com fevereiro bissexto', () => {
  assert.equal(ultimoDiaDoMes('2026-11'), '2026-11-30');
  assert.equal(ultimoDiaDoMes('2026-12'), '2026-12-31');
  assert.equal(ultimoDiaDoMes('2028-02'), '2028-02-29');
  assert.equal(ultimoDiaDoMes('2027-02'), '2027-02-28');
});

test('até 7 categorias ficam como estão; acima disso, o resto vira Outras', () => {
  // Array.from({ length: 7 }, fn) = lista de 7 itens feitos pela fn (como [fn(i) for i in range(7)])
  const sete = Array.from({ length: 7 }, (_, i) => ({ categoria: `C${i}`, total: 70 - i }));
  assert.deepEqual(juntarOutras(sete), sete);
  const nove = [...sete, { categoria: 'C7', total: 5 }, { categoria: 'C8', total: 4 }];
  assert.deepEqual(juntarOutras(nove), [...sete, { categoria: 'Outras', total: 9 }]);
  assert.deepEqual(juntarOutras([]), []);
});

test('previsão: hoje e dias futuros sim, passado não', () => {
  assert.equal(temPrevisao('2026-11-29', '2026-11-29'), true);
  assert.equal(temPrevisao('2026-12-31', '2026-11-29'), true);
  assert.equal(temPrevisao('2026-11-28', '2026-11-29'), false);
});
