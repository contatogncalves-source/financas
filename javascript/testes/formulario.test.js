// Testes de formulario.js: a regra que decide se um Salvar "deu certo" (para mostrar o ✓).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { salvouComSucesso } from '../formulario.js';

test('salvou com sucesso: sem erro (resposta do Supabase, nada, ou null)', () => {
  assert.equal(salvouComSucesso({ error: null, data: [] }), true);
  assert.equal(salvouComSucesso({ data: [] }), true);
  assert.equal(salvouComSucesso(null), true);
  assert.equal(salvouComSucesso(undefined), true);
});

test('não salvou: resposta com error, ou o próprio erro devolvido (como o do orçamento)', () => {
  assert.equal(salvouComSucesso({ error: { message: 'x' } }), false);
  assert.equal(salvouComSucesso({ message: 'falhou', code: '23505' }), false);
});
