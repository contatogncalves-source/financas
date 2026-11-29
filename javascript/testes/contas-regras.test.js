// Testes de validarConta (javascript/contas-regras.js).
// Por quê: o formulário entrega textos crus; esta função decide o que é válido e
// transforma em números/centavos antes de mandar ao banco.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarConta } from '../contas-regras.js';

const cartao = { tipo: 'credito', descricao: ' Nubank roxinho ', banco: 'Nubank', bandeira: 'Mastercard',
  limite: '5.000,00', ultimos_digitos: '1234', titular: 'Gustavo', validade: '08/31',
  dia_fechamento: '3', dia_vencimento: '10' };
const conta = { tipo: 'corrente', descricao: 'Conta Itaú', banco: 'Itaú', saldo_inicial: '-150,25' };

test('cartão válido vira registro do banco', () => {
  const { erros, registro } = validarConta(cartao);
  assert.deepEqual(erros, {});
  assert.deepEqual(registro, { tipo: 'credito', descricao: 'Nubank roxinho', banco: 'Nubank',
    bandeira: 'Mastercard', limite: 500000, ultimos_digitos: '1234', titular: 'Gustavo',
    validade: '08/31', dia_fechamento: 3, dia_vencimento: 10, saldo_inicial: null });
});
test('conta corrente válida aceita saldo negativo', () => {
  const { registro } = validarConta(conta);
  assert.deepEqual(registro, { tipo: 'corrente', descricao: 'Conta Itaú', banco: 'Itaú',
    saldo_inicial: -15025, bandeira: null, limite: null, ultimos_digitos: null, titular: null,
    validade: null, dia_fechamento: null, dia_vencimento: null });
});
test('campos obrigatórios vazios', () => {
  const { erros, registro } = validarConta({ tipo: 'corrente', descricao: '', banco: ' ', saldo_inicial: '' });
  assert.equal(registro, null);
  assert.deepEqual(Object.keys(erros).sort(), ['banco', 'descricao', 'saldo_inicial']);
  assert.equal(erros.banco, 'Preencha este campo.');
});
test('cartão com campos impossíveis', () => {
  const { erros } = validarConta({ ...cartao, validade: '13/27', dia_fechamento: '0',
    dia_vencimento: '32', ultimos_digitos: '123', limite: '0' });
  assert.equal(erros.validade, 'Validade inválida (use MM/AA).');
  assert.equal(erros.dia_fechamento, 'Dia entre 1 e 31.');
  assert.equal(erros.dia_vencimento, 'Dia entre 1 e 31.');
  assert.equal(erros.ultimos_digitos, 'Digite os 4 últimos números.');
  assert.equal(erros.limite, 'O limite precisa ser maior que zero.');
});
test('dia com vírgula ou letra é recusado', () => {
  const { erros } = validarConta({ ...cartao, dia_fechamento: '3,5', dia_vencimento: 'x' });
  assert.equal(erros.dia_fechamento, 'Dia entre 1 e 31.');
  assert.equal(erros.dia_vencimento, 'Dia entre 1 e 31.');
});
test('bandeira fora da lista', () => {
  assert.equal(validarConta({ ...cartao, bandeira: 'Diners' }).erros.bandeira, 'Escolha a bandeira.');
});
test('valor inválido e descrição longa', () => {
  const { erros } = validarConta({ ...conta, saldo_inicial: 'abc', descricao: 'x'.repeat(41) });
  assert.equal(erros.saldo_inicial, 'Valor inválido.');
  assert.equal(erros.descricao, 'Use até 40 caracteres.');
});
test('tipo desconhecido', () => {
  assert.equal(validarConta({ ...conta, tipo: 'poupanca' }).erros.tipo, 'Escolha conta ou cartão.');
});
test('validade digitada sem barra (teclado numérico do celular) vira MM/AA', () => {
  assert.equal(validarConta({ ...cartao, validade: '1132' }).registro.validade, '11/32');
  assert.equal(validarConta({ ...cartao, validade: '1332' }).erros.validade, 'Validade inválida (use MM/AA).');
});
