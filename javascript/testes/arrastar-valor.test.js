// Testes de arrastar-valor.js: quanto o valor muda quando o dedo arrasta para os lados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valorArrastado } from '../arrastar-valor.js';

test('passo depende do tamanho do valor: R$ 1 abaixo de 100, R$ 10 abaixo de 1.000, R$ 50 acima', () => {
  assert.equal(valorArrastado(5000, 20), 5200);      // R$ 50 + 2 passos de R$ 1
  assert.equal(valorArrastado(50000, 20), 52000);    // R$ 500 + 2 passos de R$ 10
  assert.equal(valorArrastado(100000, 20), 110000);  // R$ 1.000 + 2 passos de R$ 50
});

test('arrastar para a esquerda diminui; nunca passa de zero', () => {
  assert.equal(valorArrastado(50000, -20), 48000);
  assert.equal(valorArrastado(300, -100), 0);
});

test('movimento menor que um passo (10 px) não muda nada; arredonda para o passo mais próximo', () => {
  assert.equal(valorArrastado(50000, 4), 50000);
  assert.equal(valorArrastado(50000, 6), 51000);
});

test('valor negativo (saldo no vermelho) não é cortado em zero', () => {
  assert.equal(valorArrastado(-5000, -20), -5200);
});
