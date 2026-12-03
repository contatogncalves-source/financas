// Testes de segurar.js e confete.js: as contas puras de "segurar para confirmar" e do confete.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { progressoDoSegurar } from '../segurar.js';
import { criarPecas, avancarPecas } from '../confete.js';

test('segurar: o progresso vai de 0 a 1 com o tempo e nunca passa disso', () => {
  assert.equal(progressoDoSegurar(0, 1100), 0);
  assert.equal(progressoDoSegurar(550, 1100), 0.5);
  assert.equal(progressoDoSegurar(1100, 1100), 1);
  assert.equal(progressoDoSegurar(5000, 1100), 1);
  assert.equal(progressoDoSegurar(-20, 1100), 0);
});

test('segurar: duração zero confirma na hora', () => {
  assert.equal(progressoDoSegurar(0, 0), 1);
});

test('confete: cria a quantidade pedida a partir do ponto de origem, com cores da lista', () => {
  const pecas = criarPecas(40, 100, 300, () => 0.5, ['#fff', '#000']);
  assert.equal(pecas.length, 40);
  assert.ok(pecas.every((p) => p.x === 100 && p.y === 300 && p.vida === 1));
  assert.ok(pecas.every((p) => ['#fff', '#000'].includes(p.cor)));
});

test('confete: a gravidade puxa para baixo e a vida diminui a cada passo', () => {
  const [p] = criarPecas(1, 0, 0, () => 0.5, ['#fff']);
  const vy0 = p.vy;
  avancarPecas([p], 1, 1000);
  assert.ok(p.vy > vy0);
  assert.ok(p.vida < 1);
});

test('confete: peça que acabou a vida ou caiu da tela sai da lista, e a lista esvazia', () => {
  let pecas = criarPecas(30, 50, 50, Math.random, ['#fff']);
  for (let i = 0; i < 400; i++) pecas = avancarPecas(pecas, 1, 600);
  assert.equal(pecas.length, 0);
});
