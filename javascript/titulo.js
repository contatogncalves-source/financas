// titulo.js — o título grande de cada tela se revela letra por letra quando a tela abre.
//
// Por quê: um toque de acabamento ao trocar de tela. Para leitor de tela nada muda: o título guarda o texto
// inteiro em aria-label e as letras soltas ficam escondidas (aria-hidden). A animação é do CSS (estilo.css,
// seção "Título que se revela"); quem usa "reduzir movimento" vê o título pronto.

const PASSO_MS = 45;      // intervalo entre letras
const LIMITE_MS = 700;    // título longo acelera para não passar disso

// Cada letra do texto com o atraso (ms) da animação dela.
export function letrasParaRevelar(texto) {
  const letras = [...texto];
  const passo = Math.min(PASSO_MS, LIMITE_MS / Math.max(letras.length - 1, 1));
  return letras.map((letra, i) => ({ letra, atraso: Math.round(i * passo) }));
}

export function revelarTitulo(titulo) {
  if (!titulo || titulo.dataset.revelado) return;
  titulo.dataset.revelado = '1';
  const texto = titulo.textContent;
  titulo.setAttribute('aria-label', texto);
  titulo.textContent = '';
  for (const { letra, atraso } of letrasParaRevelar(texto)) {
    const span = document.createElement('span');
    span.className = 'letra';
    span.setAttribute('aria-hidden', 'true');
    span.style.animationDelay = `${atraso}ms`;
    span.textContent = letra;
    titulo.append(span);
  }
}
