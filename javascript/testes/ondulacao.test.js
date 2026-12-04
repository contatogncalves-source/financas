// Testes de ondulacao.js: tamanho e posição da onda que sai do ponto tocado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geometriaDaOnda } from '../ondulacao.js';

const botao = { left: 100, top: 50, width: 200, height: 40 };

test('toque no centro: a onda é centrada no toque e cobre o botão até o canto', () => {
  const g = geometriaDaOnda(botao, 200, 70);
  assert.equal(g.diametro, 2 * Math.hypot(100, 20));
  assert.equal(g.esquerda, 100 - g.diametro / 2); // toque está a 100px da borda esquerda
  assert.equal(g.topo, 20 - g.diametro / 2);
});

test('toque num canto: a onda precisa alcançar o canto oposto (maior que a do centro)', () => {
  const canto = geometriaDaOnda(botao, 100, 50);
  assert.equal(canto.diametro, 2 * Math.hypot(200, 40));
  assert.ok(canto.diametro > geometriaDaOnda(botao, 200, 70).diametro);
});
