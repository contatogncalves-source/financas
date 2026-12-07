// Testes de logoDoBanco (javascript/bancos.js).
// Por quê: o nome do banco é digitado à mão ("Itaú", "itau", "Banco Itaú"); todos devem achar a mesma logo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { logoDoBanco } from '../bancos.js';

test('acha a logo com ou sem acento, maiúsculas e espaços', () => {
  assert.equal(logoDoBanco('Itaú'), 'icones/bancos/itau.svg');
  assert.equal(logoDoBanco('  ITAU '), 'icones/bancos/itau.svg');
  assert.equal(logoDoBanco('Banco Itaú'), 'icones/bancos/itau.svg');
  assert.equal(logoDoBanco('Nubank'), 'icones/bancos/nubank.svg');
  assert.equal(logoDoBanco('banco do brasil'), 'icones/bancos/banco-do-brasil.svg');
  assert.equal(logoDoBanco('C6 Bank'), 'icones/bancos/c6-bank.svg');
  assert.equal(logoDoBanco('Mercado Pago'), 'icones/bancos/mercado-pago.svg');
});
test('banco sem logo devolve null', () => {
  assert.equal(logoDoBanco('Sicoob'), null);
  assert.equal(logoDoBanco(''), null);
});

test('cor do banco: paleta [principal, escura, clara] pelo nome; banco desconhecido recebe cinza', async () => {
  const { corDoBanco } = await import('../bancos.js');
  assert.deepEqual(corDoBanco('Nubank'), ['#820AD1', '#3A0463', '#B05CF0']);
  assert.deepEqual(corDoBanco('Banco Itaú'), corDoBanco('itau'));
  assert.equal(corDoBanco('Itaú')[0], '#EC7000');
  assert.deepEqual(corDoBanco('Banco Qualquer'), ['#3A3A3A', '#111111', '#7A7A7A']);
  assert.deepEqual(corDoBanco(undefined), corDoBanco('Banco Qualquer'));
});
