// rolo.js — "números que rolam": quando um número muda, só os DÍGITOS diferentes rolam (o antigo sai e o
// novo entra, para cima se o número subiu e para baixo se desceu); o resto fica parado.
//
// Por quê assim: trocar o texto de uma vez é seco, e contar do zero a cada mudança cansa. Aqui o olho vê
// exatamente o que mudou. O texto completo continua num trecho escondido (so-leitor-de-tela), então o leitor
// de tela lê "R$ 4.870,15" inteiro, e não dígito por dígito. A animação é do CSS (estilo.css, seção "rolo").
// colunasDoRolo é pura e testada no Node; rolarTexto mexe na página.

const ehDigito = (c) => c !== undefined && c >= '0' && c <= '9';

// Compara os textos alinhados pela DIREITA (centavos com centavos). Para cada caractere do texto novo:
// { novo, velho, muda }. Só dígitos rolam: letras, vírgula, ponto e "R$" ficam como estão.
export function colunasDoRolo(antes, depois) {
  return [...depois].map((novo, i) => {
    const velho = antes[antes.length - (depois.length - i)];
    return { novo, velho, muda: ehDigito(novo) && velho !== novo };
  });
}

// Mostra "texto" dentro de "el", rolando os dígitos que mudaram em relação a "antes".
// direcao: 'sobe' (o número aumentou) ou 'desce'. Sem texto anterior, só mostra (nada a comparar).
export function rolarTexto(el, antes, texto, direcao) {
  if (!antes || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = texto; return; }
  const escondido = document.createElement('span');
  escondido.className = 'so-leitor-de-tela';
  escondido.textContent = texto;
  const rolo = document.createElement('span');
  rolo.className = 'rolo';
  rolo.setAttribute('aria-hidden', 'true');
  for (const { novo, velho, muda } of colunasDoRolo(antes, texto)) {
    const coluna = document.createElement('span');
    coluna.className = muda ? `rc muda ${direcao}` : 'rc';
    if (muda && ehDigito(velho)) {
      const saindo = document.createElement('i');
      saindo.className = 'velho';
      saindo.textContent = velho;
      coluna.append(saindo);
    }
    const entrando = document.createElement(muda ? 'i' : 'span');
    if (muda) entrando.className = 'novo';
    entrando.textContent = novo;
    coluna.append(entrando);
    rolo.append(coluna);
  }
  el.replaceChildren(escondido, rolo);
}
