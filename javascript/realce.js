// realce.js — no computador, um único realce desliza de cartão em cartão sob o mouse (em vez de cada
// cartão acender sozinho). Só aparência: o cartão continua igual, o realce é uma camada por cima que
// não recebe cliques. No celular (sem mouse) não faz nada.
//
// Por quê assim: as listas são desenhadas por vários arquivos; um ouvinte no documento serve a todas.
// O realce mora dentro da lista (o pai do cartão) e é recriado se a lista for redesenhada.

export function ligarRealce() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const porLista = new WeakMap(); // lista → seu elemento de realce
  let ativo = null;
  const esconder = () => { if (ativo) ativo.style.opacity = '0'; };

  document.addEventListener('mouseover', (e) => {
    const item = e.target.closest?.('.item');
    const lista = item?.parentElement;
    if (!lista || item.classList.contains('apagada')) return esconder();
    if (getComputedStyle(lista).position === 'static') lista.style.position = 'relative';
    let realce = porLista.get(lista);
    if (!realce || !realce.isConnected) {
      realce = document.createElement('div');
      realce.className = 'realce-item';
      realce.setAttribute('aria-hidden', 'true');
      lista.append(realce);
      porLista.set(lista, realce);
    }
    if (ativo && ativo !== realce) ativo.style.opacity = '0';
    ativo = realce;
    const veioDeFora = realce.style.opacity !== '1';
    realce.classList.toggle('sem-transicao', veioDeFora); // ao aparecer, nasce já no lugar; depois desliza
    Object.assign(realce.style, {
      width: `${item.offsetWidth}px`, height: `${item.offsetHeight}px`,
      transform: `translate(${item.offsetLeft}px, ${item.offsetTop}px)`, opacity: '1',
    });
    if (veioDeFora) requestAnimationFrame(() => requestAnimationFrame(() => realce.classList.remove('sem-transicao')));
  });
  document.addEventListener('mouseleave', esconder);
}
