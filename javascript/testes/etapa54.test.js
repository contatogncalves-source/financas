// Testes da etapa 54: valores negativos em reais ficam vermelhos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ehNegativo, formatarReais } from '../dinheiro.js';

test('reconhece valor negativo com "−", com "-" e o formato do Intl', () => {
  assert.equal(ehNegativo('− R$ 12,00'), true);
  assert.equal(ehNegativo('- R$ 12,00'), true);
  assert.equal(ehNegativo(formatarReais(-1500)), true);
  assert.equal(ehNegativo('−US$ 3,10'), true);
});

test('positivo, zero e texto sem dinheiro não são negativos', () => {
  assert.equal(ehNegativo('+ R$ 12,00'), false);
  assert.equal(ehNegativo('R$ 12,00'), false);
  assert.equal(ehNegativo(formatarReais(0)), false);
  assert.equal(ehNegativo('−5,10%'), false);
  assert.equal(ehNegativo('Falta R$ 10,00'), false);
});
