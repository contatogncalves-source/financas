// Testes de contagem.js: a conta de quanto o número já subiu a cada instante da animação.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valorDaContagem } from '../contagem.js';

test('começa no valor de partida e termina exatamente no valor final', () => {
  assert.equal(valorDaContagem(0, 389592, 0, 900), 0);
  assert.equal(valorDaContagem(0, 389592, 900, 900), 389592);
  assert.equal(valorDaContagem(0, 389592, 5000, 900), 389592); // depois do fim, fica no valor final
});

test('só sobe quando o alvo é maior e só desce quando é menor (nunca passa do alvo)', () => {
  let anterior = 0;
  for (let t = 0; t <= 900; t += 50) {
    const v = valorDaContagem(0, 1000, t, 900);
    assert.ok(v >= anterior && v <= 1000);
    anterior = v;
  }
  assert.equal(valorDaContagem(1000, 0, 450, 900) < 1000, true);
  assert.equal(valorDaContagem(1000, 0, 450, 900) >= 0, true);
});

test('o resultado é sempre um número inteiro (centavos) e funciona com valores negativos', () => {
  for (let t = 0; t <= 900; t += 37) assert.ok(Number.isInteger(valorDaContagem(0, -32000, t, 900)));
  assert.equal(valorDaContagem(0, -32000, 900, 900), -32000);
  assert.equal(valorDaContagem(-500, 500, 900, 900), 500);
});

test('o início é rápido e o fim é suave (efeito de frenagem)', () => {
  const metade = valorDaContagem(0, 1000, 450, 900);
  assert.ok(metade > 500); // com frenagem, passa da metade antes da metade do tempo
});

test('partida igual ao alvo ou duração zero: já mostra o valor final', () => {
  assert.equal(valorDaContagem(700, 700, 100, 900), 700);
  assert.equal(valorDaContagem(0, 700, 0, 0), 700);
});
