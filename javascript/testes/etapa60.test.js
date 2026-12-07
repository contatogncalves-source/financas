// Testes da etapa 60: tema rosa (escolha do tema guardada neste aparelho).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { temaValido } from '../tema.js';

test('só "rosa" e "escuro" são temas; qualquer outra coisa vira o escuro', () => {
  assert.equal(temaValido('rosa'), 'rosa');
  assert.equal(temaValido('escuro'), 'escuro');
  assert.equal(temaValido('azul'), 'escuro');
  assert.equal(temaValido(null), 'escuro');
  assert.equal(temaValido(undefined), 'escuro');
});
