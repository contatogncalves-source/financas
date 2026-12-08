// anel.js — o gráfico "Saiu por categoria" do Início: uma rosca em SVG com o total no meio.
//
// Por quê assim: sem biblioteca (o Chart.js saiu do app). Cada fatia é um círculo com traço tracejado
// (stroke-dasharray = quanto do círculo é desenhado); o CSS faz o traço crescer ao abrir (classe "desenha").
// As fatias vêm de fatiasDoAnel (inicio-regras.js, testada no Node). Tocar numa fatia (ou na linha da
// legenda) mostra a categoria e o valor no meio. Os valores ficam em HTML, não em SVG: assim o olho de
// ocultar valores (valores-ocultos.js) também os cobre.
// Regra de segurança: nomes de categoria entram com textContent, nunca innerHTML.

import { fatiasDoAnel } from './inicio-regras.js';
import { formatarReais } from './dinheiro.js';
import { elemento } from './formulario.js';

const RAIO = 38;
const VOLTA = 2 * Math.PI * RAIO;
const NS = 'http://www.w3.org/2000/svg';
const sv = (nome, atributos) => {
  const no = document.createElementNS(NS, nome);
  for (const [k, v] of Object.entries(atributos)) no.setAttribute(k, v);
  return no;
};

// area = onde desenhar; lista = [{ categoria, total }] do mês, do maior para o menor.
export function desenharAnel(area, lista) {
  area.textContent = '';
  const fatias = fatiasDoAnel(lista, VOLTA);
  if (!fatias.length) {
    area.append(elemento('p', 'vazio-mini', 'Nada saiu neste mês.'));
    return;
  }
  const total = fatias.reduce((s, f) => s + f.total, 0);
  const caixa = elemento('div', 'anel');
  const svg = sv('svg', { viewBox: '0 0 100 100', role: 'img',
    'aria-label': `Saídas por categoria: ${fatias.map((f) => `${f.categoria} ${f.percentual}%`).join(', ')}` });
  const grupo = sv('g', { transform: 'rotate(-90 50 50)', fill: 'none', 'stroke-width': 12 });
  svg.append(grupo);
  const meio = elemento('div', 'anel-meio');
  const meioNome = elemento('small', '', 'Saiu no mês');
  const meioValor = elemento('strong', '', formatarReais(total));
  meio.append(meioNome, meioValor);
  caixa.append(svg, meio);

  const legenda = elemento('ul', 'anel-legenda');
  const circulos = [];
  const linhas = [];
  let ativa = -1;
  // Escolher uma fatia: ela fica mais forte, as outras esmaecem e o meio mostra o valor dela. Escolher de novo desfaz.
  const escolher = (i) => {
    ativa = ativa === i ? -1 : i;
    caixa.classList.toggle('com-escolha', ativa >= 0);
    circulos.forEach((c, j) => c.classList.toggle('escolhida', j === ativa));
    linhas.forEach((l, j) => l.classList.toggle('escolhida', j === ativa));
    meioNome.textContent = ativa >= 0 ? fatias[ativa].categoria : 'Saiu no mês';
    meioValor.textContent = formatarReais(ativa >= 0 ? fatias[ativa].total : total);
  };

  fatias.forEach((f, i) => {
    const c = sv('circle', { cx: 50, cy: 50, r: RAIO, 'stroke-dashoffset': f.deslocamento });
    c.style.setProperty('--traco', f.tamanho); // o CSS usa isto quando a classe "desenha" entra
    c.classList.add('anel-fatia', `tom-${i}`);
    c.addEventListener('click', () => escolher(i));
    grupo.append(c);
    circulos.push(c);

    const li = elemento('li', `anel-linha tom-${i}`);
    const botao = elemento('button', '');
    botao.type = 'button';
    botao.append(elemento('i', 'anel-ponto'), elemento('span', 'anel-nome', f.categoria),
      elemento('span', 'anel-pct', `${f.percentual}%`), elemento('span', 'anel-valor', formatarReais(f.total)));
    botao.addEventListener('click', () => escolher(i));
    li.append(botao);
    legenda.append(li);
    linhas.push(li);
  });

  area.append(caixa, legenda);
  // Dois quadros depois: o círculo já está na tela com o traço zerado e então cresce até o tamanho certo.
  requestAnimationFrame(() => requestAnimationFrame(() => caixa.classList.add('desenha')));
}
