// ondulacao.js — "ondulação no toque": uma onda translúcida sai do ponto onde o dedo tocou o botão,
// cresce até cobrir o botão todo e some (0,6 s). Só enfeite: o botão funciona igual sem ela.
//
// Por quê assim: um único ouvinte no documento (delegação) liga o efeito a TODOS os botões, inclusive os
// que as telas criam depois. Quem desenha e anima é o CSS (estilo.css, seção "Ondulação"); aqui só
// calculamos onde a onda nasce e qual o tamanho.
// Fica de fora quem já tem gesto próprio: botões de segurar (.segurar) e o trilho de pagar (.trilho).

// Onda centrada no toque, grande o bastante para alcançar o canto mais distante do botão.
// `caixa` = getBoundingClientRect() do botão; x e y = posição do toque na tela.
export function geometriaDaOnda(caixa, x, y) {
  const dx = x - caixa.left;
  const dy = y - caixa.top;
  const longe = Math.hypot(Math.max(dx, caixa.width - dx), Math.max(dy, caixa.height - dy));
  const diametro = 2 * longe;
  return { diametro, esquerda: dx - diametro / 2, topo: dy - diametro / 2 };
}

export function ligarOndulacao() {
  document.addEventListener('pointerdown', (e) => {
    const botao = e.target.closest?.('.botao-principal, .botao-secundario');
    if (!botao || botao.disabled || botao.closest('.segurar, .trilho')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const g = geometriaDaOnda(botao.getBoundingClientRect(), e.clientX, e.clientY);
    const onda = document.createElement('span');
    onda.className = 'onda';
    onda.style.cssText = `width:${g.diametro}px;height:${g.diametro}px;left:${g.esquerda}px;top:${g.topo}px`;
    botao.append(onda);
    onda.addEventListener('animationend', () => onda.remove());
  });
}
