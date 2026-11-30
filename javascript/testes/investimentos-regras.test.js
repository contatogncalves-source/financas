// Testes de investimentos-regras.js: conferir o ativo digitado, decidir se um preço está velho,
// avisar quando o robô parou, agrupar a lista e mostrar preços com muitas casas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TIPOS, validarAtivo, situacaoDoPreco, roboParado, agruparPorTipo, formatarPreco,
} from '../investimentos-regras.js';

test('tipos na ordem dos grupos', () => {
  assert.deepEqual(TIPOS.map((t) => t.id), ['acao', 'fii', 'acao_exterior', 'cripto', 'tesouro', 'fundo']);
});

test('ticker e símbolo viram maiúsculas sem espaços', () => {
  assert.deepEqual(validarAtivo({ tipo: 'acao', codigo: ' petr4 ', nome: '' }),
    { erros: {}, registro: { tipo: 'acao', codigo: 'PETR4', nome: null } });
  assert.equal(validarAtivo({ tipo: 'cripto', codigo: 'usd-c' }).registro.codigo, 'USD-C');
  assert.equal(validarAtivo({ tipo: 'acao_exterior', codigo: 'brk b' }).erros.codigo, 'Use só letras e números.');
  assert.equal(validarAtivo({ tipo: 'acao', codigo: 'PETR-4' }).erros.codigo, 'Use só letras e números.');
});

test('CNPJ do fundo: 14 números, gravado com pontuação', () => {
  assert.equal(validarAtivo({ tipo: 'fundo', codigo: '12345678000190' }).registro.codigo, '12.345.678/0001-90');
  assert.equal(validarAtivo({ tipo: 'fundo', codigo: '12.345.678/0001-90' }).registro.codigo, '12.345.678/0001-90');
  assert.equal(validarAtivo({ tipo: 'fundo', codigo: '1234' }).erros.codigo, 'CNPJ com 14 números.');
});

test('Tesouro fica como veio da lista; nome opcional até 40', () => {
  const r = validarAtivo({ tipo: 'tesouro', codigo: 'Tesouro IPCA+ 2035', nome: ' Aposentadoria ' });
  assert.deepEqual(r.registro, { tipo: 'tesouro', codigo: 'Tesouro IPCA+ 2035', nome: 'Aposentadoria' });
  assert.equal(validarAtivo({ tipo: 'acao', codigo: 'X', nome: 'x'.repeat(41) }).erros.nome, 'Use até 40 caracteres.');
});

test('faltando tipo ou código', () => {
  const { erros, registro } = validarAtivo({});
  assert.equal(registro, null);
  assert.equal(erros.tipo, 'Escolha o tipo.');
  assert.equal(erros.codigo, 'Preencha este campo.');
});

const agora = '2026-11-29T15:00:00Z';
const horasAtras = (h) => new Date(Date.parse(agora) - h * 3600000).toISOString();

test('preço velho depende do tipo', () => {
  assert.equal(situacaoDoPreco({ tipo: 'cripto', cotado_em: horasAtras(23) }, agora), 'ok');
  assert.equal(situacaoDoPreco({ tipo: 'cripto', cotado_em: horasAtras(25) }, agora), 'desatualizado');
  assert.equal(situacaoDoPreco({ tipo: 'acao', cotado_em: horasAtras(95) }, agora), 'ok');
  assert.equal(situacaoDoPreco({ tipo: 'acao', cotado_em: horasAtras(97) }, agora), 'desatualizado');
  assert.equal(situacaoDoPreco({ tipo: 'tesouro', cotado_em: horasAtras(97) }, agora), 'desatualizado');
  assert.equal(situacaoDoPreco({ tipo: 'fundo', cotado_em: horasAtras(143) }, agora), 'ok');
  assert.equal(situacaoDoPreco({ tipo: 'fundo', cotado_em: horasAtras(145) }, agora), 'desatualizado');
  assert.equal(situacaoDoPreco({ tipo: 'acao', cotado_em: null }, agora), 'sem-preco');
});

test('robô parado: a execução mais recente passou de 24 horas', () => {
  assert.equal(roboParado([], agora), null);
  assert.equal(roboParado([{ rotina: 'frequente', fim: horasAtras(2) }, { rotina: 'diaria', fim: horasAtras(40) }], agora), null);
  assert.equal(roboParado([{ rotina: 'frequente', fim: '2026-11-26T18:00:00Z' }], agora), '26/11');
});

test('agrupa na ordem dos tipos, só grupos com ativos, por código', () => {
  const grupos = agruparPorTipo([
    { tipo: 'cripto', codigo: 'BTC' }, { tipo: 'acao', codigo: 'VALE3' }, { tipo: 'acao', codigo: 'PETR4' },
  ]);
  assert.deepEqual(grupos.map((g) => [g.tipo, g.nome, g.ativos.map((a) => a.codigo)]),
    [['acao', 'Ações', ['PETR4', 'VALE3']], ['cripto', 'Cripto', ['BTC']]]);
});

test('preço com poucas ou muitas casas', () => {
  assert.equal(formatarPreco('37.82000000', 'BRL'), 'R$ 37,82');
  assert.equal(formatarPreco('512340.12345678', 'BRL'), 'R$ 512.340,12');
  assert.equal(formatarPreco('1.23456789', 'BRL'), 'R$ 1,23');
  // cota de fundo: as 8 casas importam (é assim que o extrato mostra)
  assert.equal(formatarPreco('1.23456789', 'BRL', 'fundo'), 'R$ 1,23456789');
  assert.equal(formatarPreco('1.20000000', 'BRL', 'fundo'), 'R$ 1,20');
  assert.equal(formatarPreco('0.00012345', 'BRL'), 'R$ 0,00012345');
  assert.equal(formatarPreco('0.5', 'BRL'), 'R$ 0,50');
  assert.equal(formatarPreco('231.4', 'USD'), 'US$ 231,40');
});
