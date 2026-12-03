// deslizante.js — abas deslizantes: a pílula branca desliza de uma opção para a outra (Saída/Entrada,
// Conta/Cartão, Repetir) em vez de aparecer de repente.
//
// Por quê assim: cada opção continua sendo um <button aria-pressed="true|false"> (o resto do app já mexe
// nesse atributo). Este módulo só LÊ qual está marcada e diz ao CSS onde a pílula deve ficar, por duas
// variáveis: --i (posição da escolhida) e --n (quantas opções). Quem desenha e anima é o CSS (estilo.css).
// Se o JavaScript falhar, o CSS volta ao jeito antigo (a opção marcada fica branca na hora).

// Posição da opção marcada numa lista de valores de aria-pressed; -1 se nenhuma está marcada.
export function indiceDoSelecionado(pressionados) {
  return pressionados.findIndex((v) => v === 'true');
}

// Liga o efeito a um grupo de opções (o elemento com class="segmento").
export function ligarDeslizante(grupo) {
  const botoes = [...grupo.querySelectorAll('button')];
  const atualizar = () => {
    // Só contam as opções que aparecem (em Transações, "Parcelada" some quando a conta não é cartão).
    const visiveis = botoes.filter((b) => !b.hidden);
    const i = indiceDoSelecionado(visiveis.map((b) => b.getAttribute('aria-pressed')));
    grupo.style.setProperty('--n', visiveis.length);
    grupo.style.setProperty('--i', Math.max(i, 0));
    grupo.style.setProperty('--visivel', i === -1 ? 0 : 1);
  };
  // O resto do app troca a escolha mudando aria-pressed (e esconde opções com hidden): observamos essas
  // mudanças, sem precisar mexer lá.
  new MutationObserver(atualizar).observe(grupo, { attributes: true, attributeFilter: ['aria-pressed', 'hidden'], subtree: true });
  atualizar();
  grupo.classList.add('desliza');
}
