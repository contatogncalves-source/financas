// Testes de formatarReais e lerReais (javascript/dinheiro.js).
// Por quê: dinheiro errado é o pior erro que o app pode ter. Guardamos tudo em centavos
// inteiros e só convertemos na hora de mostrar ou de ler o que foi digitado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatarReais, lerReais } from '../dinheiro.js';

// O Intl põe um "espaço fixo" (\u00a0) depois do R$, para o valor não quebrar de linha.
const R = (s) => s.replace(' ', '\u00a0');
test('formata centavos', () => {
  assert.equal(formatarReais(123456), R('R$ 1.234,56'));
  assert.equal(formatarReais(0), R('R$ 0,00'));
  assert.equal(formatarReais(5), R('R$ 0,05'));
  assert.equal(formatarReais(-3000), '-' + R('R$ 30,00'));
});
test('lê valores válidos em centavos', () => {
  assert.equal(lerReais('1.234,56'), 123456);
  assert.equal(lerReais('1234,5'), 123450);
  assert.equal(lerReais('1234'), 123400);
  assert.equal(lerReais('R$ 50'), 5000);
  assert.equal(lerReais('  0,99 '), 99);
  assert.equal(lerReais('-30'), -3000);
  assert.equal(lerReais('1.000.000'), 100000000);
});
test('recusa valores inválidos', () => {
  for (const t of ['', '   ', 'abc', '12,345', '1,2,3', '1.23', '12a', ',50', '--5'])
    assert.equal(lerReais(t), null, t);
});
