// Testes de deslizar.js: as contas do arrasto da linha (onde ela está, se abre ao soltar, se o gesto é horizontal).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posicaoDoArrasto, abrirAoSoltar, gestoHorizontal } from '../deslizar.js';

test('posição: segue o dedo, nunca vai para a direita nem passa muito dos botões', () => {
  assert.equal(posicaoDoArrasto(0, -50, 158), -50);
  assert.equal(posicaoDoArrasto(0, 40, 158), 0);            // para a direita do começo: fica parada
  assert.equal(posicaoDoArrasto(-158, 30, 158), -128);      // linha já aberta, arrastada de volta
  assert.equal(posicaoDoArrasto(0, -400, 158), -174);       // passa um pouco (16 px) e para
});

test('ao soltar: passou da metade dos botões abre; antes disso volta', () => {
  assert.equal(abrirAoSoltar(-100, 158), true);
  assert.equal(abrirAoSoltar(-80, 158), true);
  assert.equal(abrirAoSoltar(-79, 158), false);
  assert.equal(abrirAoSoltar(0, 158), false);
});

test('gesto horizontal: mais de 8 px e mais para o lado do que para cima/baixo', () => {
  assert.equal(gestoHorizontal(-20, 5), true);
  assert.equal(gestoHorizontal(-5, 2), false);              // pequeno demais: pode ser um toque
  assert.equal(gestoHorizontal(-20, 30), false);            // é rolagem da lista
});
