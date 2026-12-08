// Testes de investimentos-regras.js: conferir o ativo digitado, decidir se um preço está velho,
// avisar quando o robô parou, agrupar a lista e mostrar preços com muitas casas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TIPOS, validarAtivo, situacaoDoPreco, roboParado, agruparPorTipo, formatarPreco, cdiAoAno, problemaDoRobo, direcaoDoPreco, ativosDaFaixa,
} from '../investimentos-regras.js';

test('tipos na ordem dos grupos', () => {
  assert.deepEqual(TIPOS.map((t) => t.id), ['acao', 'fii', 'acao_exterior', 'cripto', 'tesouro', 'cdb', 'fundo']);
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

// CDB e LCI no estilo da caixinha: nome livre + taxa em % do CDI.
test('CDB: nome livre e taxa em % do CDI', () => {
  assert.deepEqual(validarAtivo({ tipo: 'cdb', codigo: ' Caixinha Nubank ', taxa_cdi: '102,5' }),
    { erros: {}, registro: { tipo: 'cdb', codigo: 'Caixinha Nubank', nome: null, taxa_cdi: 102.5 } });
  assert.equal(validarAtivo({ tipo: 'cdb', codigo: 'X' }).erros.taxa_cdi, 'Informe a % do CDI.');
  assert.equal(validarAtivo({ tipo: 'cdb', codigo: 'X', taxa_cdi: '0' }).erros.taxa_cdi, 'De 1 a 1000% do CDI.');
  assert.equal(validarAtivo({ tipo: 'cdb', codigo: 'X', taxa_cdi: 'abc' }).erros.taxa_cdi, 'De 1 a 1000% do CDI.');
  assert.equal(validarAtivo({ tipo: 'cdb', codigo: 'x'.repeat(61), taxa_cdi: '100' }).erros.codigo, 'Use até 60 caracteres.');
  // outros tipos não levam taxa
  assert.equal('taxa_cdi' in validarAtivo({ tipo: 'acao', codigo: 'PETR4', taxa_cdi: '100' }).registro, false);
});

test('CDI do dia vira taxa ao ano (252 dias úteis), vezes a % do CDI', () => {
  // 0,050788% ao dia → ~13,65% ao ano
  assert.equal(cdiAoAno('0.050788', 100).toFixed(2), '13.65');
  // 110% vale sobre o CDI de cada dia (é assim que o banco calcula), não sobre a taxa anual
  assert.equal(cdiAoAno('0.050788', 110).toFixed(2), '15.11');
});

test('problema na última execução do robô aparece para o Gustavo', () => {
  assert.equal(problemaDoRobo([]), null);
  assert.equal(problemaDoRobo([{ rotina: 'frequente', ok: true, detalhe: null, fim: '2026-11-29T14:00:00Z' }]), null);
  assert.equal(problemaDoRobo([
    { rotina: 'frequente', ok: true, detalhe: null, fim: '2026-11-29T14:00:00Z' },
    { rotina: 'diaria', ok: false, detalhe: 'CDI não respondeu: tempo esgotado', fim: '2026-11-29T01:00:00Z' },
  ]), 'CDI não respondeu: tempo esgotado');
});

test('direção do preço: subiu, caiu, ou nada (primeira vez, igual ou sem preço)', () => {
  assert.equal(direcaoDoPreco(10, 10.5), 'subiu');
  assert.equal(direcaoDoPreco('10.00', '9.99'), 'caiu');       // o banco pode mandar números como texto
  assert.equal(direcaoDoPreco(10, 10), null);
  assert.equal(direcaoDoPreco(10, '10.000'), null);
  assert.equal(direcaoDoPreco(null, 10), null);                // nunca vimos este preço: não há o que comparar
  assert.equal(direcaoDoPreco(undefined, 10), null);
  assert.equal(direcaoDoPreco(10, null), null);                // ativo sem preço
  assert.equal(direcaoDoPreco('abc', 10), null);
});

test('faixa de cotações: só ativos com preço (sem CDB, erro ou sem preço), e só se forem 3 ou mais', () => {
  const a = (codigo, extra = {}) => ({ id: codigo, codigo, tipo: 'acao', preco_brl: '10', erro: null, ...extra });
  const tres = [a('A'), a('B'), a('C')];
  assert.deepEqual(ativosDaFaixa(tres).map((x) => x.codigo), ['A', 'B', 'C']);
  assert.deepEqual(ativosDaFaixa([...tres, a('D', { tipo: 'cdb' }), a('E', { erro: 'x' }), a('F', { preco_brl: null })]).map((x) => x.codigo), ['A', 'B', 'C']);
  assert.deepEqual(ativosDaFaixa([a('A'), a('B')]), []);        // poucos: rolar não faz sentido
  assert.deepEqual(ativosDaFaixa([]), []);
});

// ---------- minigráfico da carteira (etapa 64) ----------
import { minigrafico } from '../investimentos-regras.js';

test('minigráfico: pontos do mais antigo ao mais novo, preço maior = ponto mais alto, e a direção', () => {
  const g = minigrafico([{ dia: '2026-12-02', preco: '10' }, { dia: '2026-12-03', preco: '15' }, { dia: '2026-12-04', preco: '20' }], 90, 24);
  assert.equal(g.direcao, 'subiu');
  // largura 90 e altura 24 com 2 de folga em cima e embaixo: o menor preço desce até y=22 e o maior sobe até y=2
  assert.equal(g.pontos, '0,22 45,12 90,2');
});

test('minigráfico: ordena pelo dia mesmo que as linhas cheguem fora de ordem, e vê quando caiu', () => {
  const g = minigrafico([{ dia: '2026-12-04', preco: '8' }, { dia: '2026-12-02', preco: '10' }], 90, 24);
  assert.equal(g.direcao, 'caiu');
  assert.equal(g.pontos, '0,2 90,22');
});

test('minigráfico: preço parado fica reto no meio, e com menos de 2 dias não há gráfico', () => {
  assert.equal(minigrafico([{ dia: '2026-12-02', preco: '63' }, { dia: '2026-12-03', preco: '63' }], 90, 24).pontos, '0,12 90,12');
  assert.equal(minigrafico([{ dia: '2026-12-02', preco: '63' }], 90, 24), null);
  assert.equal(minigrafico([], 90, 24), null);
});

test('minigráfico: com rendimento da carteira, a cor segue o rendimento (o número ao lado), não os 30 dias', () => {
  const caiu30dias = [{ dia: '2026-12-02', preco: '10' }, { dia: '2026-12-04', preco: '8' }];
  assert.equal(minigrafico(caiu30dias, 90, 24, 0.05).direcao, 'subiu');   // lucro na carteira
  assert.equal(minigrafico(caiu30dias, 90, 24, -0.02).direcao, 'caiu');
  assert.equal(minigrafico(caiu30dias, 90, 24, 0).direcao, 'igual');
  assert.equal(minigrafico(caiu30dias, 90, 24, null).direcao, 'caiu');    // fora da carteira: vale a tendência
  assert.equal(minigrafico(caiu30dias, 90, 24).pontos, '0,2 90,22');      // o desenho da linha não muda
});
