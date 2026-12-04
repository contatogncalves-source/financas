// Testes de rolo.js: quais DÍGITOS de um número mudam (os que "rolam"), alinhando os textos pela direita.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colunasDoRolo } from '../rolo.js';

const mudou = (antes, depois) => colunasDoRolo(antes, depois).filter((x) => x.muda).map((x) => [x.velho, x.novo]);

test('só o dígito diferente muda; o resto fica parado', () => {
  assert.deepEqual(mudou('R$ 4.820,15', 'R$ 4.870,15'), [['2', '7']]);
  assert.equal(colunasDoRolo('R$ 4.820,15', 'R$ 4.870,15').length, 'R$ 4.870,15'.length);
});

test('número que ganha um dígito: alinha pela direita; o dígito novo entra sem velho', () => {
  assert.deepEqual(mudou('9', '10'), [[undefined, '1'], ['9', '0']]);
});

test('letras, vírgula, ponto e símbolo nunca rolam (só dígitos)', () => {
  assert.deepEqual(mudou('R$ 999,00', 'R$ 1.000,00').map(([v, n]) => n), ['1', '0', '0', '0']);
  assert.equal(colunasDoRolo('R$ 1,00', 'R$ 2,00').find((x) => x.novo === 'R').muda, false);
});

test('texto igual: nada muda', () => {
  assert.equal(colunasDoRolo('12', '12').some((x) => x.muda), false);
});
