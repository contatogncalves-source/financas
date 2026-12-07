// trilho.js — "deslize para pagar": um botão redondo que se arrasta até o fim de um trilho para confirmar.
//
// Por quê: pagar uma fatura é uma ação séria; arrastar até o fim exige intenção (um toque sem querer não
// paga). Soltar antes do fim devolve o botão ao começo e nada acontece. Para teclado e leitor de tela, o
// botão também confirma com Enter/Espaço (um "click" sem toque, detail 0), então ninguém fica sem caminho.
// As contas são puras e testadas no Node; ligarTrilho mexe na página.

import { elemento } from './formulario.js';

const LARGURA_BOTAO = 44;
const MARGEM = 4;
const FIM = 0.92; // a partir de quanto do trilho o arrasto conta como completo

// Onde o botão fica (px a partir do começo), preso entre 0 e o máximo.
export function posicaoDoTrilho(x, maximo) {
  return Math.min(Math.max(x, 0), maximo);
}

// O arrasto chegou perto o bastante do fim? Trilho sem largura (escondido) nunca confirma.
export function chegouAoFim(x, maximo) {
  return maximo > 0 && x >= maximo * FIM;
}

// Preenche "trilho" (um <div class="trilho">) e liga o arrasto. aoConfirmar roda quando o botão chega ao fim.
// Devolve { reiniciar }: volta o botão ao começo (para quando o pagamento deu erro e a pessoa pode tentar de novo).
export function ligarTrilho(trilho, aoConfirmar, rotulo) {
  const enchimento = elemento('span', 'trilho-fill');
  const texto = elemento('span', 'trilho-texto', rotulo);
  const botao = elemento('button', 'trilho-botao', '→');
  botao.type = 'button';
  botao.setAttribute('aria-label', rotulo);
  trilho.replaceChildren(enchimento, texto, botao);

  let x = 0;
  let inicioX = 0;
  let arrastando = false;
  const maximo = () => trilho.clientWidth - LARGURA_BOTAO - MARGEM * 2;
  const mover = (px, animar) => {
    x = px;
    botao.classList.toggle('arrastando', !animar);
    botao.style.transform = px === 0 ? '' : `translateX(${px}px)`;
    enchimento.style.width = px === 0 ? '0' : `${px + LARGURA_BOTAO + MARGEM}px`;
  };
  function reiniciar() {
    trilho.classList.remove('trilho-pronto', 'trilho-pago');
    texto.textContent = rotulo;
    botao.textContent = '→';
    mover(0, true);
  }
  // Pagamento gravado: o botão vira um escudo verde com ✓ e o texto diz "Pago" (a tela espera um instante antes de fechar).
  function confirmar() {
    trilho.classList.add('trilho-pago');
    texto.textContent = 'Pago';
    botao.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>';
  }
  function concluir() {
    trilho.classList.add('trilho-pronto');
    texto.textContent = 'Pagando…';
    botao.textContent = '✓';
    mover(Math.max(maximo(), 0), true);
    aoConfirmar();
  }

  botao.addEventListener('pointerdown', (e) => {
    if (trilho.classList.contains('trilho-pronto')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    arrastando = true;
    inicioX = e.clientX - x;
    botao.setPointerCapture?.(e.pointerId);
  });
  botao.addEventListener('pointermove', (e) => {
    if (arrastando) mover(posicaoDoTrilho(e.clientX - inicioX, maximo()), false);
  });
  const soltar = () => {
    if (!arrastando) return;
    arrastando = false;
    if (chegouAoFim(x, maximo())) concluir(); else mover(0, true);
  };
  botao.addEventListener('pointerup', soltar);
  botao.addEventListener('pointercancel', soltar);
  // "click" com detail 0 = Enter/Espaço ou leitor de tela (sem arrastar): confirma direto.
  botao.addEventListener('click', (e) => {
    if (e.detail === 0 && !trilho.classList.contains('trilho-pronto')) concluir();
  });
  return { reiniciar, confirmar };
}
