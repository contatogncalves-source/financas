// progresso-rolagem.js — uma linha fina no topo da tela que enche conforme você rola a página.
//
// Por quê: em listas longas (Transações do mês) mostra o quanto falta. Só enfeite: não aparece quando a
// página cabe inteira na tela. O desenho é CSS (estilo.css, seção "Barra de rolagem").

// Quanto da página já foi rolado, de 0 a 1. `topo` = scrollY; `total` = altura da página; `visivel` = altura da tela.
export function progressoDaRolagem(topo, total, visivel) {
  const alcance = total - visivel;
  if (alcance <= 0) return 0;
  return Math.min(1, Math.max(0, topo / alcance));
}

export function ligarProgressoDeRolagem() {
  const barra = document.createElement('div');
  barra.className = 'progresso-rolagem';
  barra.setAttribute('aria-hidden', 'true');
  document.body.append(barra);
  const atualizar = () => {
    const raiz = document.documentElement;
    barra.style.transform = `scaleX(${progressoDaRolagem(window.scrollY, raiz.scrollHeight, window.innerHeight)})`;
    barra.hidden = raiz.scrollHeight <= window.innerHeight + 40; // página curta: sem barra
  };
  addEventListener('scroll', atualizar, { passive: true });
  addEventListener('resize', atualizar);
  addEventListener('hashchange', () => setTimeout(atualizar, 300)); // tela nova = página de outro tamanho
  new MutationObserver(atualizar).observe(document.getElementById('tela'), { childList: true, subtree: true });
  atualizar();
}
