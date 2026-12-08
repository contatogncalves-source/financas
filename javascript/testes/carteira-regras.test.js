// Testes de carteira-regras.js: conferir uma compra ou venda, sugerir o valor em R$, mostrar
// percentuais e somar o resumo da carteira.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarMovimento, valorSugerido, formatarPercentual, resumoDaCarteira, ajustarQuantidade } from '../carteira-regras.js';

const base = { tipo: 'compra', data: '2026-11-30', hora: '14:40', quantidade: '100', preco: '37,82', valor: '3.782,00', conta_id: 'c1' };

test('compra de ação vira registro (quantidade e preço como texto decimal, valor em centavos)', () => {
  assert.deepEqual(validarMovimento(base, { tipoAtivo: 'acao' }), {
    erros: {},
    registro: { tipo: 'compra', data_hora: '2026-11-30T14:40:00-03:00', quantidade: '100', preco: '37.82',
      valor: 378200, conta_id: 'c1' },
  });
});

test('ação e FII só com quantidade inteira; os outros até 8 casas', () => {
  assert.equal(validarMovimento({ ...base, quantidade: '10,5' }, { tipoAtivo: 'fii' }).erros.quantidade, 'Use um número inteiro.');
  assert.equal(validarMovimento({ ...base, quantidade: '0,00350000' }, { tipoAtivo: 'cripto' }).registro.quantidade, '0.0035');
  assert.equal(validarMovimento({ ...base, quantidade: '0,123456789' }, { tipoAtivo: 'cripto' }).erros.quantidade, 'Use até 8 casas decimais.');
  assert.equal(validarMovimento({ ...base, quantidade: '0' }, { tipoAtivo: 'acao' }).erros.quantidade, 'O valor precisa ser maior que zero.');
});

test('sem conta = "Já estava na carteira" (conta_id vazio)', () => {
  assert.equal(validarMovimento({ ...base, conta_id: '' }, { tipoAtivo: 'acao' }).registro.conta_id, null);
});

test('vender mais do que tinha naquela data', () => {
  const venda = { ...base, tipo: 'venda', quantidade: '250' };
  assert.equal(validarMovimento(venda, { tipoAtivo: 'acao', cotasNaData: 200 }).erros.quantidade, 'Você tinha só 200 nessa data.');
  assert.deepEqual(validarMovimento({ ...venda, quantidade: '200' }, { tipoAtivo: 'acao', cotasNaData: 200 }).erros, {});
});

test('caixinha: só valor e data; quantidade e preço ficam vazios', () => {
  const r = validarMovimento({ tipo: 'compra', data: '2026-11-30', hora: '14:40', valor: '1.000,00', conta_id: '' }, { tipoAtivo: 'cdb' });
  assert.deepEqual(r.registro, { tipo: 'compra', data_hora: '2026-11-30T14:40:00-03:00', quantidade: null, preco: null, valor: 100000, conta_id: null });
  assert.equal(validarMovimento({ tipo: 'compra', data: '2026-11-30', hora: '14:40', valor: '' }, { tipoAtivo: 'cdb' }).erros.valor, 'Preencha este campo.');
});

test('valor sugerido em centavos; ação dos EUA vezes o dólar', () => {
  assert.equal(valorSugerido('100', '37,82', 'BRL'), 378200);
  assert.equal(valorSugerido('3', '190', 'USD', '5.4321'), 309630);   // 3 × 190 × 5,4321 = 3096,297
  assert.equal(valorSugerido('', '37,82', 'BRL'), null);
  assert.equal(valorSugerido('3', '190', 'USD', null), null);           // sem dólar, não chuta
});

test('percentual com sinal', () => {
  assert.equal(formatarPercentual(0.1234), '+12,34%');
  assert.equal(formatarPercentual(-0.051), '−5,10%');
  assert.equal(formatarPercentual(0), '0,00%');
  assert.equal(formatarPercentual(null), '—');
});

test('resumo soma só os ativos com preço', () => {
  const r = resumoDaCarteira([
    { investido: 662000, valor_atual: 756400, sem_preco: false },
    { investido: 3000000, valor_atual: 3142077, sem_preco: false },
    { investido: 524000, valor_atual: null, sem_preco: true },
  ]);
  assert.deepEqual(r, { valorAtual: 3898477, investido: 3662000, rendimento: 3898477 / 3662000 - 1, semPreco: 1 });
  assert.deepEqual(resumoDaCarteira([]), { valorAtual: 0, investido: 0, rendimento: null, semPreco: 0 });
});

// Revisão final: muitos teclados de Android mostram "." primeiro. Um "." solto é decimal;
// só "1.000" / "1.234,56" (grupos de 3) são milhar.
test('ponto decimal ou de milhar, sem multiplicar por engano', () => {
  const q = (texto, tipoAtivo = 'cripto') => validarMovimento({ ...base, quantidade: texto }, { tipoAtivo });
  assert.equal(q('0.5').registro.quantidade, '0.5');
  assert.equal(q('31.25').registro.quantidade, '31.25');
  assert.equal(q('1.000', 'acao').registro.quantidade, '1000');
  assert.equal(q('1.234,56').registro.quantidade, '1234.56');
  assert.equal(q('1.5', 'fii').erros.quantidade, 'Use um número inteiro.');   // não vira 15
  assert.equal(q('1.2.3').erros.quantidade, 'Número inválido.');
  assert.equal(q('12.34,5').erros.quantidade, 'Número inválido.');
  assert.equal(validarMovimento({ ...base, preco: '31.25' }, { tipoAtivo: 'acao' }).registro.preco, '31.25');
});

test('botões + e −: 1 cota por toque (0,01 em cripto), nunca abaixo de zero', () => {
  assert.equal(ajustarQuantidade('10', 1, 'fii'), '11');
  assert.equal(ajustarQuantidade('10', -1, 'acao'), '9');
  assert.equal(ajustarQuantidade('', 1, 'acao'), '1');             // campo vazio conta como 0
  assert.equal(ajustarQuantidade('abc', 1, 'acao'), '1');
  assert.equal(ajustarQuantidade('0', -1, 'acao'), '0');           // não fica negativo
  assert.equal(ajustarQuantidade('1.000', 1, 'acao'), '1001');     // ponto de milhar
  assert.equal(ajustarQuantidade('0,5', 1, 'cripto'), '0,51');
  assert.equal(ajustarQuantidade('0,1', 1, 'cripto'), '0,11');     // sem 0,10999…
  assert.equal(ajustarQuantidade('0,005', -1, 'cripto'), '0');
});

// ---------- valor líquido da caixinha: IR + IOF (etapa 68) ----------
import { liquidoDaCaixinha } from '../carteira-regras.js';

test('caixinha líquida: R$ 300 aplicados há 24 dias, rendimento bruto R$ 2,46 → líquido R$ 301,47 (confere com o Nubank)', () => {
  const r = liquidoDaCaixinha({ investido: 30000, valorAtual: 30246, aplicacoes: [{ valor: 30000, data: '2026-11-13' }], hoje: '2026-12-07' });
  // IOF de 23% sobre o rendimento (23 dias) e depois IR de 22,5% sobre o que sobrou
  assert.deepEqual(r, { liquido: 30147, imposto: 99 });
});

test('caixinha líquida: depois de 30 dias o IOF zera e fica só o IR de 22,5%', () => {
  const r = liquidoDaCaixinha({ investido: 30000, valorAtual: 30500, aplicacoes: [{ valor: 30000, data: '2026-10-01' }], hoje: '2026-12-07' });
  assert.deepEqual(r, { liquido: 30387, imposto: 113 });   // 500 × 22,5% = 112,5 → arredonda para 113
});

test('caixinha líquida: sem rendimento não há imposto', () => {
  assert.deepEqual(liquidoDaCaixinha({ investido: 30000, valorAtual: 30000, aplicacoes: [{ valor: 30000, data: '2026-12-07' }], hoje: '2026-12-07' }),
    { liquido: 30000, imposto: 0 });
});

test('caixinha líquida: duas aplicações, a mais antiga rende mais e paga menos IOF', () => {
  const r = liquidoDaCaixinha({ investido: 20000, valorAtual: 20100,
    aplicacoes: [{ valor: 10000, data: '2026-10-01' }, { valor: 10000, data: '2026-12-01' }], hoje: '2026-12-07' });
  assert.ok(r.imposto > 22 && r.imposto < 45);   // entre só IR (22) e IOF alto em tudo
  assert.equal(r.liquido, 20100 - r.imposto);
});

test('caixinha líquida: depois de um resgate só conta a parte que ficou investida', () => {
  // aplicou 300, resgatou metade (investido 150): o rendimento 123 é da parte que ficou
  const r = liquidoDaCaixinha({ investido: 15000, valorAtual: 15123, aplicacoes: [{ valor: 30000, data: '2026-11-13' }], hoje: '2026-12-07' });
  assert.deepEqual(r, { liquido: 15073, imposto: 50 });
});

import { linhaComLiquido } from '../carteira-regras.js';

test('linha da carteira com líquido: troca o valor, guarda o bruto e o imposto e refaz o rendimento', () => {
  const linha = { ativo_id: 'c1', investido: 30000, valor_atual: 30246, rendimento: 0.0082, sem_preco: false };
  const movimentos = [{ tipo: 'compra', valor: 30000, data_hora: '2026-11-13T12:00:00-03:00' }];
  const r = linhaComLiquido(linha, movimentos, '2026-12-07');
  assert.equal(r.valor_atual, 30147);
  assert.equal(r.valor_bruto, 30246);
  assert.equal(r.imposto, 99);
  assert.ok(Math.abs(r.rendimento - (30147 / 30000 - 1)) < 1e-9);
});
