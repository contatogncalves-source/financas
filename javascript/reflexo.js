// reflexo.js — um brilho suave segue o dedo/mouse sobre os cartões de banco (.cartao-cc).
// O CSS desenha o brilho na posição --gx/--gy; aqui só atualizamos essas duas variáveis.

// Posição do ponteiro dentro do cartão, presa às bordas.
export function posicaoDoReflexo(r, clientX, clientY) {
  const preso = (v, max) => Math.min(Math.max(v, 0), max);
  return { x: preso(clientX - r.left, r.width), y: preso(clientY - r.top, r.height) };
}

export function ligarReflexo() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const mover = (e) => {
    const cartao = e.target.closest?.('.cartao-cc');
    if (!cartao) return;
    const p = posicaoDoReflexo(cartao.getBoundingClientRect(), e.clientX, e.clientY);
    cartao.style.setProperty('--gx', `${p.x}px`);
    cartao.style.setProperty('--gy', `${p.y}px`);
  };
  const sair = (e) => {
    const cartao = e.target.closest?.('.cartao-cc');
    if (cartao) { cartao.style.removeProperty('--gx'); cartao.style.removeProperty('--gy'); }
  };
  document.addEventListener('pointermove', mover, { passive: true });
  document.addEventListener('pointerup', sair);
  document.addEventListener('pointerout', (e) => { if (e.target.classList?.contains('cartao-cc')) sair(e); });
}
