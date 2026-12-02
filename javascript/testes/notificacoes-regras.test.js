// Testes de notificacoes-regras.js: a chave pública do push em bytes e o estado da tela de notificações.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chaveParaBytes, estadoDasNotificacoes, TIPOS_DE_AVISO } from '../notificacoes-regras.js';

test('chave base64url vira bytes (com - e _ no lugar de + e /, sem preenchimento)', () => {
  // [251, 255, 191] em base64 é "+/+/" ; em base64url fica "-_-_" (sem "=")
  assert.deepEqual([...chaveParaBytes('-_-_')], [251, 255, 191]);
  assert.deepEqual([...chaveParaBytes('AQI')], [1, 2]); // sem "=" no fim
});

test('estado: cada situação tem sua tela', () => {
  const base = { suportado: true, temChave: true, permissao: 'default', inscrito: false };
  assert.equal(estadoDasNotificacoes({ ...base, suportado: false }), 'nao-suportado');
  assert.equal(estadoDasNotificacoes({ ...base, temChave: false }), 'sem-chave');
  assert.equal(estadoDasNotificacoes({ ...base, permissao: 'denied' }), 'bloqueado');
  assert.equal(estadoDasNotificacoes(base), 'desligado');
  assert.equal(estadoDasNotificacoes({ ...base, permissao: 'granted' }), 'desligado');
  assert.equal(estadoDasNotificacoes({ ...base, permissao: 'granted', inscrito: true }), 'ligado');
});

test('os tipos de aviso são os 9 do robô (iguais ao check do SQL 12)', () => {
  assert.deepEqual(TIPOS_DE_AVISO.map((t) => t.tipo), ['fatura_vence', 'fatura_fechou', 'assinatura_amanha',
    'orcamento', 'saldo_negativo', 'meta', 'ultima_parcela', 'resumo_mes', 'cotacao_parada']);
});
