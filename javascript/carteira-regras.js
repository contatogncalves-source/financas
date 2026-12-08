// carteira-regras.js — regras puras da carteira: conferir uma compra ou venda (ou aplicação/resgate
// na caixinha), sugerir o valor em R$, mostrar percentuais e somar o resumo.
//
// Por quê separado da tela: regras sem banco nem HTML, testadas no Node (npm test).
// As contas da carteira (custo médio, caixinha pelo CDI) ficam no banco, na função carteira()
// (sql/08_carteira.sql); o banco também confere de novo (ex.: não vender mais do que tinha).

import { lerReais } from './dinheiro.js';
import { paraDataHora, deDataHora } from './datas.js';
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

// ---------- Caixinha: valor líquido estimado (IR + IOF) ----------
// IOF regressivo sobre o RENDIMENTO: 96% no 1º dia, caindo até 0% no 30º. Índice = dias de aplicação.
const IOF = [96, 96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3];
// IR regressivo sobre o que sobrou do rendimento: 22,5% até 180 dias, 20% até 360, 17,5% até 720, 15% depois.
const irDoPrazo = (dias) => (dias <= 180 ? 0.225 : dias <= 360 ? 0.2 : dias <= 720 ? 0.175 : 0.15);
const diasEntre = (de, ate) => Math.round((Date.UTC(...ate.split('-').map((n, i) => (i === 1 ? n - 1 : +n))) - Date.UTC(...de.split('-').map((n, i) => (i === 1 ? n - 1 : +n)))) / 86400000);

// investido e valorAtual em centavos (valorAtual é o bruto que o banco calcula); aplicacoes = só as compras da
// caixinha [{ valor (centavos), data 'AAAA-MM-DD' }]; hoje 'AAAA-MM-DD'. Devolve { liquido, imposto } em centavos.
// Só vale se o resgate fosse hoje: é uma estimativa. O imposto de cada aplicação usa a idade dela (dias − 1: o Nubank
// conta até ontem, e assim confere com o saldo dele). O rendimento é repartido entre as aplicações em proporção a
// valor × idade (quem está há mais tempo rendeu mais).
// shortcut: depois de resgates, assume que todas as aplicações encolhem na mesma proporção; upgrade se houver resgate parcial relevante.
export function liquidoDaCaixinha({ investido, valorAtual, aplicacoes, hoje }) {
  const bruto = valorAtual - investido;
  if (bruto <= 0 || !aplicacoes.length) return { liquido: valorAtual, imposto: 0 };
  const aplicado = aplicacoes.reduce((s, a) => s + a.valor, 0);
  const restante = aplicado > 0 ? Math.min(investido / aplicado, 1) : 1;   // parte que sobrou depois dos resgates
  const lotes = aplicacoes.map((a) => ({ valor: a.valor * restante, dias: Math.max(diasEntre(a.data, hoje) - 1, 0) }));
  let pesos = lotes.map((l) => l.valor * l.dias);
  if (pesos.every((p) => p === 0)) pesos = lotes.map((l) => l.valor);   // todas de hoje: reparte pelo valor
  const somaPesos = pesos.reduce((s, p) => s + p, 0);
  let imposto = 0;
  lotes.forEach((l, i) => {
    const rendimento = (bruto * pesos[i]) / somaPesos;
    const iof = rendimento * ((IOF[l.dias] ?? 0) / 100);
    imposto += iof + (rendimento - iof) * irDoPrazo(l.dias);
  });
  imposto = Math.round(imposto);
  return { liquido: valorAtual - imposto, imposto };
}

// Uma linha de carteira() da caixinha com o valor LÍQUIDO no lugar do bruto (valor_atual e rendimento).
// Guarda valor_bruto e imposto. movimentos = os movimentos desse ativo. Quem mostra a caixinha (Investimentos, Metas)
// usa esta função, para o número ser sempre o mesmo.
export function linhaComLiquido(linha, movimentos, hoje) {
  const aplicacoes = movimentos.filter((m) => m.tipo === 'compra').map((m) => ({ valor: Number(m.valor), data: deDataHora(m.data_hora).data }));
  const investido = Number(linha.investido);
  const { liquido, imposto } = liquidoDaCaixinha({ investido, valorAtual: Number(linha.valor_atual), aplicacoes, hoje });
  return { ...linha, valor_bruto: linha.valor_atual, imposto, valor_atual: liquido, rendimento: investido > 0 ? liquido / investido - 1 : linha.rendimento };
}
