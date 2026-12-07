// arrastar-valor.js — "arrastar para ajustar": nos campos de dinheiro, arrastar o dedo para os lados
// sobe ou desce o valor (a cada 10 px, um passo). Tocar sem arrastar continua abrindo o teclado.
//
// Por quê assim: um único ouvinte no documento liga o efeito a todos os campos de valor (os que têm
// placeholder "0,00"), inclusive os criados depois pelas telas. O dinheiro continua em centavos inteiros.
// shortcut: só toque/caneta; com o mouse, arrastar selecionaria o texto — upgrade se virar necessário no computador.

import { formatarReais, lerReais } from './dinheiro.js';

const PX_POR_PASSO = 10;

// Passo em centavos conforme o tamanho do valor: R$ 1 abaixo de 100, R$ 10 abaixo de 1.000, R$ 50 acima.
function passoEmCentavos(centavos) {
  const reais = Math.abs(centavos) / 100;
  return reais < 100 ? 100 : reais < 1000 ? 1000 : 5000;
}

// Valor depois de arrastar `deltaPx` pixels (positivo = direita = aumenta). Não cruza o zero se começou nele.
export function valorArrastado(centavos, deltaPx) {
  const passos = Math.round(deltaPx / PX_POR_PASSO);
  const novo = centavos + passos * passoEmCentavos(centavos);
  return centavos >= 0 ? Math.max(0, novo) : novo;
}

const CAMPO = 'input[inputmode="decimal"][placeholder="0,00"]';

export function ligarArrastarValor() {
  let atual = null; // { campo, x, y, inicio, arrastando }
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const campo = e.target.closest?.(CAMPO);
    // Campo já com foco: o toque serve para mover o cursor, não para arrastar.
    if (!campo || campo === document.activeElement || campo.readOnly || campo.disabled) return;
    atual = { campo, x: e.clientX, y: e.clientY, inicio: campo.value.trim() === '' ? 0 : lerReais(campo.value) ?? 0, arrastando: false };
  });
  document.addEventListener('pointermove', (e) => {
    if (!atual) return;
    const dx = e.clientX - atual.x;
    if (!atual.arrastando) {
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(e.clientY - atual.y)) return; // ainda é um toque (ou rolagem vertical)
      atual.arrastando = true;
      atual.campo.setPointerCapture(e.pointerId);
      atual.campo.classList.add('arrastando-valor');
    }
    const centavos = valorArrastado(atual.inicio, dx);
    // Sem "R$": o campo guarda só o número, como quando a pessoa digita (lerReais aceita os dois).
    atual.campo.value = formatarReais(centavos).replace(/^(-?)R\$\s*/, '$1').replace(/\u00a0/g, '');
    atual.campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const soltar = () => { atual?.campo.classList.remove('arrastando-valor'); atual = null; };
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', soltar);
}
