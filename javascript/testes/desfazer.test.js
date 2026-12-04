// Testes de desfazer.js: a regra da exclusão adiada (uma pendente por vez; concluir, desfazer e trocar).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarPendente } from '../desfazer.js';

const item = (nome, log) => ({ aoExcluir: () => log.push(`excluiu ${nome}`), aoDesfazer: () => log.push(`desfez ${nome}`) });

test('concluir executa a exclusão uma única vez', () => {
  const log = [];
  const p = criarPendente();
  p.agendar(item('A', log));
  assert.equal(p.concluir(), true);
  assert.equal(p.concluir(), false);          // já concluída: segunda chamada não faz nada
  assert.deepEqual(log, ['excluiu A']);
});

test('desfazer cancela: nada é excluído', () => {
  const log = [];
  const p = criarPendente();
  p.agendar(item('A', log));
  p.desfazer();
  p.concluir();
  assert.deepEqual(log, ['desfez A']);
});

test('uma nova exclusão conclui a anterior na hora (só a última pode ser desfeita)', () => {
  const log = [];
  const p = criarPendente();
  p.agendar(item('A', log));
  p.agendar(item('B', log));
  assert.deepEqual(log, ['excluiu A']);
  p.desfazer();
  assert.deepEqual(log, ['excluiu A', 'desfez B']);
});

test('sem nada pendente, concluir e desfazer não fazem nada', () => {
  const p = criarPendente();
  assert.equal(p.concluir(), false);
  p.desfazer();
});
