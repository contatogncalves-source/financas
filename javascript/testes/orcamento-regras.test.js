// Testes de orcamento-regras.js: limites do mês, situação do gasto, linhas do cartão e o que gravar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limitesDoMes, situacaoDoGasto, linhasDoOrcamento, mudancasDoOrcamento } from '../orcamento-regras.js';

const fixo = (id, categoria, valor) => ({ id, categoria, mes: null, valor });
const doMes = (id, categoria, mes, valor) => ({ id, categoria, mes: `${mes}-01`, valor });

test('limites: o fixo vale; o ajuste do mês vence o fixo; ajuste de outro mês é ignorado', () => {
  const linhas = [fixo('a', 'Mercado', 80000), doMes('b', 'Mercado', '2026-12', 110000),
    doMes('c', 'Lazer', '2026-11', 1), fixo('d', 'Lazer', 35000)];
  const r = limitesDoMes(linhas, '2026-12');
  assert.deepEqual(r.find((x) => x.categoria === 'Mercado'), { categoria: 'Mercado', limite: 110000, ajustado: true, fixo: 80000 });
  assert.deepEqual(r.find((x) => x.categoria === 'Lazer'), { categoria: 'Lazer', limite: 35000, ajustado: false, fixo: 35000 });
});

test('limites: categoria só com ajuste do mês também conta', () => {
  const r = limitesDoMes([doMes('x', 'Viagem', '2026-12', 50000)], '2026-12');
  assert.deepEqual(r, [{ categoria: 'Viagem', limite: 50000, ajustado: true, fixo: null }]);
});

test('situação: abaixo de 80% ok, de 80% até o limite atenção, acima estourou', () => {
  assert.equal(situacaoDoGasto(7999, 10000), 'ok');
  assert.equal(situacaoDoGasto(8000, 10000), 'atencao');
  assert.equal(situacaoDoGasto(10000, 10000), 'atencao');
  assert.equal(situacaoDoGasto(10001, 10000), 'estourou');
});

test('linhas: junta gasto sem diferenciar maiúsculas, calcula restante e ordena pelo uso', () => {
  const limites = limitesDoMes([fixo('a', 'Mercado', 80000), fixo('b', 'Transporte', 40000), fixo('c', 'Saúde', 20000)], '2026-12');
  const { linhas, total } = linhasDoOrcamento(limites, [
    { categoria: 'mercado', total: 52000 }, { categoria: 'Transporte', total: 43000 }, { categoria: 'Outras', total: 999 }]);
  assert.deepEqual(linhas.map((l) => l.categoria), ['Transporte', 'Mercado', 'Saúde']);
  assert.deepEqual(linhas[0], { categoria: 'Transporte', limite: 40000, gasto: 43000, restante: -3000, situacao: 'estourou', percentual: 107, ajustado: false });
  assert.equal(linhas[2].gasto, 0);
  assert.deepEqual(total, { gasto: 95000, limite: 140000 });
});

test('gravar fixo: cria, altera, apaga e ignora o que não mudou', () => {
  const existentes = [fixo('a', 'Mercado', 80000), fixo('b', 'Lazer', 35000), fixo('c', 'Saúde', 20000)];
  const m = mudancasDoOrcamento(existentes, 'fixo', '2026-12',
    { Mercado: 90000, Lazer: 35000, Saúde: null, Viagem: 10000, Casa: null });
  assert.deepEqual(m, { inserir: [{ categoria: 'Viagem', mes: null, valor: 10000 }], atualizar: [{ id: 'a', valor: 90000 }], apagar: ['c'] });
});

test('gravar mês: valor diferente do fixo vira ajuste; igual ao fixo ou vazio apaga o ajuste', () => {
  const existentes = [fixo('a', 'Mercado', 80000), fixo('b', 'Lazer', 35000), doMes('c', 'Lazer', '2026-12', 50000),
    fixo('d', 'Saúde', 20000), doMes('e', 'Saúde', '2026-12', 30000)];
  const m = mudancasDoOrcamento(existentes, 'mes', '2026-12',
    { Mercado: 110000, Lazer: 35000, Saúde: null, Viagem: 5000 });
  assert.deepEqual(m, {
    inserir: [{ categoria: 'Mercado', mes: '2026-12-01', valor: 110000 }, { categoria: 'Viagem', mes: '2026-12-01', valor: 5000 }],
    atualizar: [], apagar: ['c', 'e'],
  });
});
