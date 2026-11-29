// Testes da função mensagemDeErro (javascript/mensagens.js).
// Por quê: o Supabase responde erros em inglês e técnicos; o Gustavo precisa ler
// uma frase clara em português, e cada tipo de problema tem uma frase diferente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mensagemDeErro } from '../mensagens.js';

test('sem erro devolve null', () => assert.equal(mensagemDeErro(null), null));
test('credencial errada', () =>
  assert.equal(mensagemDeErro({ message: 'Invalid login credentials', status: 400 }),
    'E-mail ou senha incorretos.'));
test('sem internet', () =>
  assert.equal(mensagemDeErro({ message: 'Failed to fetch' }),
    'Sem conexão com a internet. Tente de novo.'));
test('sem internet no Firefox', () =>
  assert.equal(mensagemDeErro({ message: 'NetworkError when attempting to fetch resource.' }),
    'Sem conexão com a internet. Tente de novo.'));
test('muitas tentativas', () =>
  assert.equal(mensagemDeErro({ message: 'x', status: 429 }),
    'Muitas tentativas. Espere um minuto e tente de novo.'));
test('qualquer outro erro', () =>
  assert.equal(mensagemDeErro({ message: 'boom', status: 500 }),
    'Não foi possível entrar. Tente de novo.'));
