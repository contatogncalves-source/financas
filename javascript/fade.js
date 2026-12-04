// fade.js — itens de lista entram com um fade curto, um depois do outro.
//
// Por quê assim: as listas do app são desenhadas por vários arquivos. Em vez de mexer em todos, um
// observador único percebe quando itens novos entram na página e dá a eles a classe "entra" (a animação
// está no estilo.css). Quem usa "reduzir movimento" não vê a animação (o CSS desliga).
// Duas travas para não cansar: só os 10 primeiros itens animam, e uma mesma lista não anima de novo
// por 2 segundos (um redesenho logo após o primeiro não faz a tela piscar).

const PASSO_MS = 40;
const MAXIMO = 10;
const PAUSA_MS = 2000;
const ITENS = '.item, .ativo, .meta, .faixa-fatura, .item-desliza'; // a faixa da fatura (Contas) entra junto do cartão

// Atraso do item de posição i (0, 1, 2…), ou null se ele não deve animar.
export function atrasoDoItem(i) {
  return i < MAXIMO ? i * PASSO_MS : null;
}

export function ligarFade() {
  const ultima = new WeakMap(); // lista (elemento pai) → quando animou pela última vez
  new MutationObserver((mudancas) => {
    const agora = Date.now();
    const porLista = new Map();
    for (const mudanca of mudancas) {
      for (const no of mudanca.addedNodes) {
        if (no.nodeType !== 1) continue;
        const achados = no.matches(ITENS) ? [no, ...no.querySelectorAll(ITENS)] : [...no.querySelectorAll(ITENS)];
        for (const item of achados) {
          const lista = item.parentElement;
          if (!lista || lista.classList.contains('item-desliza')) continue; // o item dentro da caixa de deslizar: quem anima é a caixa
          if (!porLista.has(lista)) porLista.set(lista, []);
          porLista.get(lista).push(item);
        }
      }
    }
    for (const [lista, itens] of porLista) {
      if (agora - (ultima.get(lista) ?? 0) < PAUSA_MS) continue;
      ultima.set(lista, agora);
      itens.forEach((item, i) => {
        const atraso = atrasoDoItem(i);
        if (atraso === null) return;
        item.style.setProperty('--atraso', `${atraso}ms`);
        item.classList.add('entra');
        item.addEventListener('animationend', () => item.classList.remove('entra'), { once: true });
      });
    }
  }).observe(document.body, { childList: true, subtree: true });
}
