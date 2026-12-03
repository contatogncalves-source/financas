// graficos.js — desenha os dois gráficos simples do app em SVG (sem biblioteca): as barras de gasto
// por dia (Transações) e a linha do saldo no mês (Início).
//
// Por quê SVG puro: são só retas e retângulos, e o SVG escala sozinho com a largura da tela.
// As contas (qual ponto vai onde) estão em graficos-regras.js, testadas no Node. Aqui só se monta o desenho.
// Cores vêm das variáveis do CSS (currentColor e classes), então o tema escuro vale aqui também.

import { formatarReais } from './dinheiro.js';
import { pontosDoSaldo } from './graficos-regras.js';

const SVG = 'http://www.w3.org/2000/svg';

// Cria um elemento SVG com atributos: svg('rect', { x: 0, width: 10 }).
function svg(nome, atributos = {}) {
  const el = document.createElementNS(SVG, nome);
  for (const [chave, valor] of Object.entries(atributos)) el.setAttribute(chave, valor);
  return el;
}

// Barras de gasto por dia. valores = centavos por dia (dia 1 na posição 0); rotulo = texto de baixo.
// A barra do dia que mais gastou fica branca; as outras, cinza; dia sem gasto é um tracinho.
export function barrasPorDia(valores, rotulo) {
  const caixa = document.createElement('div');
  caixa.className = 'grafico-barras';
  const maximo = Math.max(...valores, 1);
  const total = valores.reduce((a, b) => a + b, 0);
  const desenho = svg('svg', { viewBox: '0 0 310 56', role: 'img' });
  desenho.setAttribute('aria-label', `${rotulo}: ${formatarReais(total)} no mês`);
  const passo = 310 / valores.length;
  valores.forEach((v, i) => {
    const altura = v === 0 ? 1.5 : Math.max((v / maximo) * 52, 3);
    desenho.append(svg('rect', {
      x: i * passo + passo * 0.18, y: 56 - altura, width: passo * 0.64, height: altura, rx: 1.5,
      class: v === 0 ? 'barra-zero' : v === maximo ? 'barra-maior' : 'barra-dia',
    }));
  });
  const legenda = document.createElement('p');
  legenda.className = 'grafico-legenda';
  legenda.textContent = rotulo;
  caixa.append(desenho, legenda);
  return caixa;
}

// Linha do saldo no mês: contínua até hoje (real), tracejada daí em diante (previsto).
// serie = [{ dia, saldo }] do mês inteiro; hoje = 'AAAA-MM-DD'.
export function linhaDoSaldo(serie, hoje) {
  const caixa = document.createElement('div');
  caixa.className = 'grafico-saldo';
  if (serie.length < 2) return caixa;
  const { passado, futuro } = pontosDoSaldo(serie, hoje, 310, 44);
  const desenho = svg('svg', { viewBox: '0 0 310 44', role: 'img' });
  const saldos = serie.map((p) => p.saldo);
  desenho.setAttribute('aria-label',
    `Saldo ao longo do mês: de ${formatarReais(saldos[0])} a ${formatarReais(saldos[saldos.length - 1])}, `
    + `mínimo ${formatarReais(Math.min(...saldos))}, máximo ${formatarReais(Math.max(...saldos))}`);
  const pontos = (lista) => lista.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  if (passado.length > 1) desenho.append(svg('polyline', { points: pontos(passado), class: 'linha-real', fill: 'none' }));
  if (futuro.length > 1) desenho.append(svg('polyline', { points: pontos(futuro), class: 'linha-prevista', fill: 'none' }));
  const hojeNaSerie = serie.findIndex((p) => p.dia === hoje);
  if (hojeNaSerie !== -1) {
    const [x, y] = pontosDoSaldo(serie, hoje, 310, 44).passado.at(-1);
    desenho.append(svg('circle', { cx: x, cy: y, r: 2.5, class: 'ponto-hoje' }));
  }
  caixa.append(desenho);
  return caixa;
}
