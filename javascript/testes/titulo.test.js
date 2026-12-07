// Testes de titulo.js: o atraso de cada letra do título que se revela.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { letrasParaRevelar } from '../titulo.js';

test('cada letra ganha um atraso maior que a anterior, começando em 0', () => {
  const letras = letrasParaRevelar('Metas');
  assert.deepEqual(letras.map((l) => l.letra), ['M', 'e', 't', 'a', 's']);
  assert.equal(letras[0].atraso, 0);
  for (let i = 1; i < letras.length; i++) assert.ok(letras[i].atraso > letras[i - 1].atraso);
});

test('título longo não demora demais: o último atraso fica abaixo de 700 ms', () => {
  const letras = letrasParaRevelar('Contas e cartões de crédito do mês');
  assert.ok(letras.at(-1).atraso <= 700);
});

test('espaço continua no lugar (para o texto não grudar) e conta na sequência', () => {
  const letras = letrasParaRevelar('Contas e cartões');
  assert.equal(letras[6].letra, ' ');
  assert.equal(letras.length, 'Contas e cartões'.length);
});
