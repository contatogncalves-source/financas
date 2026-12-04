// carteira-regras.js — regras puras da carteira: conferir uma compra ou venda (ou aplicação/resgate
// na caixinha), sugerir o valor em R$, mostrar percentuais e somar o resumo.
//
// Por quê separado da tela: regras sem banco nem HTML, testadas no Node (npm test).
// As contas da carteira (custo médio, caixinha pelo CDI) ficam no banco, na função carteira()
// (sql/08_carteira.sql); o banco também confere de novo (ex.: não vender mais do que tinha).

import { lerReais } from './dinheiro.js';
import { paraDataHora } from './datas.js';
import { dataExiste } from './transacoes-regras.js';

// Número digitado → texto decimal com ponto ("1234.5", "0.0035"), ou null se não for um número.
// Aceita o jeito brasileiro ("1.234,5", "0,0035") e o "." decimal de muitos teclados de celular ("0.5").
// "." só é milhar em grupos de 3 ("1.000", "1.234,56"); um "." solto é a vírgula ("31.25" = 31,25).
// Fica como TEXTO: o banco guarda com 8 casas, sem passar por float.
function decimal(texto) {
  const t = (texto ?? '').trim();
  let limpo;
  if (t.includes(',')) {
    if (!/^\d{1,3}(\.\d{3})*(,\d+)?$/.test(t) && !/^\d+(,\d+)?$/.test(t)) return null;
    limpo = t.replaceAll('.', '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    limpo = t.replaceAll('.', '');   // "1.000" = mil
  } else {
    limpo = t;                       // "0.5", "31.25", "100"
  }
  if (!/^\d+(\.\d+)?$/.test(limpo)) return null;
  // tira zeros inúteis no fim das casas ("0.00350000" → "0.0035", "100.00" → "100")
  return limpo.includes('.') ? limpo.replace(/\.?0+$/, '') : limpo.replace(/^0+(?=\d)/, '');
}

const casas = (texto) => (texto.split('.')[1] ?? '').length;

// dados = textos do formulário. contexto = { tipoAtivo, cotasNaData } (cotasNaData só na venda).
export function validarMovimento(dados, { tipoAtivo, cotasNaData }) {
  const erros = {};
  const caixinha = tipoAtivo === 'cdb';

  const data = (dados.data ?? '').trim();
  if (!data) erros.data = 'Preencha este campo.';
  else if (!dataExiste(data)) erros.data = 'Data inválida.';
  const hora = (dados.hora ?? '').trim();
  if (!hora) erros.hora = 'Preencha este campo.';
  else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) erros.hora = 'Hora inválida.';

  let quantidade = null;
  let preco = null;
  if (!caixinha) {
    quantidade = decimal(dados.quantidade);
    if (!(dados.quantidade ?? '').trim()) erros.quantidade = 'Preencha este campo.';
    else if (quantidade === null) erros.quantidade = 'Número inválido.';
    else if (Number(quantidade) <= 0) erros.quantidade = 'O valor precisa ser maior que zero.';
    else if ((tipoAtivo === 'acao' || tipoAtivo === 'fii') && quantidade.includes('.')) erros.quantidade = 'Use um número inteiro.';
    else if (casas(quantidade) > 8) erros.quantidade = 'Use até 8 casas decimais.';
    else if (dados.tipo === 'venda' && cotasNaData !== undefined && Number(quantidade) > cotasNaData) {
      erros.quantidade = `Você tinha só ${String(cotasNaData).replace('.', ',')} nessa data.`;
    }

    preco = decimal(dados.preco);
    if (!(dados.preco ?? '').trim()) erros.preco = 'Preencha este campo.';
    else if (preco === null) erros.preco = 'Número inválido.';
    else if (Number(preco) <= 0) erros.preco = 'O valor precisa ser maior que zero.';
    else if (casas(preco) > 8) erros.preco = 'Use até 8 casas decimais.';
  }

  const textoValor = (dados.valor ?? '').trim();
  const valor = textoValor ? lerReais(textoValor) : null;
  if (!textoValor) erros.valor = 'Preencha este campo.';
  else if (valor === null) erros.valor = 'Valor inválido.';
  else if (valor <= 0) erros.valor = 'O valor precisa ser maior que zero.';

  if (Object.keys(erros).length) return { erros, registro: null };
  return {
    erros,
    registro: { tipo: dados.tipo, data_hora: paraDataHora(data, hora), quantidade, preco, valor, conta_id: dados.conta_id || null },
  };
}

// Quanto em R$ (centavos) dá quantidade × preço; na ação dos EUA, × o dólar. null se faltar algo.
// É só uma sugestão no formulário (o Gustavo pode corrigir pelo valor da corretora).
export function valorSugerido(quantidade, preco, moeda, dolar) {
  const q = decimal(quantidade);
  const p = decimal(preco);
  if (q === null || p === null) return null;
  const cambio = moeda === 'USD' ? Number(dolar) : 1;
  if (!cambio) return null;
  return Math.round(Number(q) * Number(p) * cambio * 100);
}

// 0.1234 → "+12,34%"; −0.051 → "−5,10%"; null → "—"
export function formatarPercentual(x) {
  if (x === null || x === undefined) return '—';
  const texto = Math.abs(x * 100).toFixed(2).replace('.', ',');
  if (Math.round(x * 10000) === 0) return '0,00%';
  return `${x > 0 ? '+' : '−'}${texto}%`;
}

// Linhas de carteira() → totais. Ativos sem preço ficam fora (e são contados para o aviso).
export function resumoDaCarteira(linhas) {
  const comPreco = linhas.filter((l) => !l.sem_preco);
  const valorAtual = comPreco.reduce((soma, l) => soma + Number(l.valor_atual), 0);
  const investido = comPreco.reduce((soma, l) => soma + Number(l.investido), 0);
  return {
    valorAtual,
    investido,
    rendimento: investido > 0 ? valorAtual / investido - 1 : null,
    semPreco: linhas.length - comPreco.length,
  };
}

// Botões + e − do campo Quantidade: soma ou tira 1 cota (0,01 em cripto, que aceita fração; as outras
// só aceitam inteiro). Devolve o texto para o campo, no jeito brasileiro ("0,51"). Nunca abaixo de zero;
// campo vazio ou inválido conta como 0. Arredonda para evitar o erro de float (0,1 + 0,01 → 0,11).
export function ajustarQuantidade(texto, direcao, tipoAtivo) {
  const n = Number(decimal(texto) ?? 0);
  const passos = tipoAtivo === 'cripto' ? 100 : 1;   // quantos passos cabem em 1 unidade
  const novo = Math.max(0, Math.round(n * passos) + direcao) / passos;
  return String(novo).replace('.', ',');
}
