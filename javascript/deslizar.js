// deslizar.js — "deslizar a linha": arrastar um item da lista para a esquerda mostra botões de ação atrás dele
// (Editar e Excluir/Desativar).
//
// Por quê assim: é um atalho a mais. Tocar na linha continua abrindo o formulário como sempre, e quem usa teclado
// ou leitor de tela segue por ele (os botões de trás ficam "inert" enquanto a linha está fechada, então não
// entram na navegação). Excluir continua exigindo SEGURAR o botão (segurar.js): arrastar nunca apaga nada.
// As contas do arrasto são puras e testadas no Node; comDeslize mexe na página.

import { elemento } from './formulario.js';
import { ligarSegurar } from './segurar.js';

const FOLGA = 16; // quanto a linha pode passar dos botões ao arrastar (dá a sensação de elástico)

// Onde a linha fica (em px, 0 ou negativo) durante o arrasto. inicial = onde estava (0 fechada, -largura aberta).
export function posicaoDoArrasto(inicial, dx, largura) {
  return Math.min(0, Math.max(-largura - FOLGA, inicial + dx));
}

// Ao soltar: passou da metade dos botões, abre; senão volta.
export function abrirAoSoltar(x, largura) {
  return x < -largura / 2;
}

// O gesto é de arrastar para o lado (e não rolar a lista nem só tocar)?
export function gestoHorizontal(dx, dy) {
  return Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy);
}

let aberta = null; // só uma linha fica aberta por vez: { fechar }

// Envolve o item e devolve o elemento que vai para a lista no lugar dele.
// acoes: [{ rotulo, aoClicar }] (botão comum) ou [{ rotulo, segurar: true, aoConfirmar, mensagem }] (segurar).
export function comDeslize(item, acoes) {
  const caixa = elemento('div', 'item-desliza');
  const atras = elemento('div', 'acoes-linha');
  atras.inert = true; // fechada: ninguém alcança estes botões por teclado ou leitor de tela
  for (const a of acoes) {
    const botao = elemento('button', a.segurar ? 'acao-linha acao-perigo' : 'acao-linha', a.rotulo);
    botao.type = 'button';
    if (a.segurar) ligarSegurar(botao, a.aoConfirmar, { rotulo: a.rotulo, mensagem: a.mensagem, duracao: 1100 });
    else botao.addEventListener('click', () => { fechar(); a.aoClicar(); });
    atras.append(botao);
  }
  caixa.append(atras, item);

  let x = 0;
  const mover = (px, animar) => {
    x = px;
    item.classList.toggle('arrastando', !animar);
    item.style.transform = px === 0 ? '' : `translateX(${px}px)`;
  };
  const estado = { fechar: () => fechar() };
  function fechar() { mover(0, true); atras.inert = true; if (aberta === estado) aberta = null; }
  function abrir() {
    if (aberta && aberta !== estado) aberta.fechar();
    mover(-atras.offsetWidth, true); atras.inert = false; aberta = estado;
  }

  let ini = null; // { x, y, de } do toque atual; null = sem toque
  let arrastando = false;
  let arrastou = false; // o último gesto foi arrasto: o "click" que vem junto não pode abrir o formulário
  item.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    ini = { x: e.clientX, y: e.clientY, de: x };
    arrastando = false;
    arrastou = false;
  });
  item.addEventListener('pointermove', (e) => {
    if (!ini) return;
    const dx = e.clientX - ini.x;
    if (!arrastando) {
      if (!gestoHorizontal(dx, e.clientY - ini.y)) return;
      arrastando = true;
      if (aberta && aberta !== estado) aberta.fechar();
      item.setPointerCapture?.(e.pointerId);
    }
    mover(posicaoDoArrasto(ini.de, dx, atras.offsetWidth), false);
  });
  const soltar = () => {
    if (!ini) return;
    const foi = arrastando;
    ini = null;
    arrastando = false;
    if (!foi) return;
    arrastou = true;
    if (abrirAoSoltar(x, atras.offsetWidth)) abrir(); else fechar();
  };
  item.addEventListener('pointerup', soltar);
  item.addEventListener('pointercancel', soltar);
  // Fase de captura na caixa: roda ANTES do clique do próprio item (o que abre o formulário).
  caixa.addEventListener('click', (e) => {
    if (!item.contains(e.target)) return; // clique nos botões de trás segue normal
    if (arrastou) { arrastou = false; e.stopPropagation(); return; }
    if (x !== 0) { e.stopPropagation(); fechar(); } // linha aberta: tocar nela só fecha
  }, true);
  return caixa;
}
