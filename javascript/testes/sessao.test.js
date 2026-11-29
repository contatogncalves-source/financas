// Testes da função sessaoMudou (javascript/sessao.js).
// Por quê: o Supabase avisa "mudou a sessão" também quando só renova o login (a cada hora)
// ou quando o app volta para a frente. Se o app redesenhar a tela nesses avisos,
// um formulário pela metade seria apagado. Só deve redesenhar quando entra ou sai alguém.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessaoMudou } from '../sessao.js';

const gustavo = { id: 'a1', email: 'g@x.com' };

test('abrir o app sem ninguém logado conta como mudança', () =>
  assert.equal(sessaoMudou(undefined, null), true));
test('entrar é mudança', () => assert.equal(sessaoMudou(null, gustavo), true));
test('sair é mudança', () => assert.equal(sessaoMudou(gustavo, null), true));
test('renovar o login do mesmo usuário NÃO é mudança', () =>
  assert.equal(sessaoMudou(gustavo, { ...gustavo }), false));
test('continuar deslogado NÃO é mudança', () => assert.equal(sessaoMudou(null, null), false));
