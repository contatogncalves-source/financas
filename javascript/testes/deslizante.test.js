// Testes de deslizante.js: qual opção está escolhida (a posição da pílula que desliza).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indiceDoSelecionado } from '../deslizante.js';

test('devolve a posição da opção marcada (aria-pressed="true")', () => {
  assert.equal(indiceDoSelecionado(['true', 'false']), 0);
  assert.equal(indiceDoSelecionado(['false', 'true']), 1);
  assert.equal(indiceDoSelecionado(['false', 'false', 'true']), 2);
});

test('nenhuma opção marcada: -1 (a pílula fica escondida)', () => {
  assert.equal(indiceDoSelecionado(['false', 'false']), -1);
  assert.equal(indiceDoSelecionado([null, null]), -1);
  assert.equal(indiceDoSelecionado([]), -1);
});
