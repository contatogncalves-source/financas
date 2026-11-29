// Testes da função telaDaRota (javascript/rotas.js).
// Por quê: a troca de tela depende do "#" da URL; se ela errar, o app abre em branco.
// Rodar com: npm test  (usa o node:test, que já vem com o Node — parecido com o unittest do Python)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { telaDaRota, TELAS } from '../rotas.js';

test('cada tela conhecida volta ela mesma', () => {
  for (const t of TELAS) assert.equal(telaDaRota('#' + t), t);
});
test('vazio, só # ou desconhecido cai em inicio', () => {
  assert.equal(telaDaRota(''), 'inicio');
  assert.equal(telaDaRota('#'), 'inicio');
  assert.equal(telaDaRota('#nada'), 'inicio');
});
test('ignora maiúsculas e barra extra', () => {
  assert.equal(telaDaRota('#Metas'), 'metas');
  assert.equal(telaDaRota('#/metas'), 'metas');
});
test('perfil é uma tela', () => {
  assert.equal(telaDaRota('#perfil'), 'perfil');
});
