// Testes de trilho.js: quando o arrasto "deslize para pagar" conta como completo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posicaoDoTrilho, chegouAoFim } from '../trilho.js';

test('posição: segue o dedo, sem sair do trilho', () => {
  assert.equal(posicaoDoTrilho(-20, 200), 0);
  assert.equal(posicaoDoTrilho(80, 200), 80);
  assert.equal(posicaoDoTrilho(500, 200), 200);
});

test('chegou ao fim: a partir de 92% do trilho', () => {
  assert.equal(chegouAoFim(184, 200), true);
  assert.equal(chegouAoFim(200, 200), true);
  assert.equal(chegouAoFim(183, 200), false);
  assert.equal(chegouAoFim(0, 200), false);
  assert.equal(chegouAoFim(0, 0), false);          // trilho sem largura (escondido): nunca confirma
});
