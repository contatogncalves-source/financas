// dock.js — no computador, os ícones do menu lateral crescem quando o mouse se aproxima (o de baixo do
// mouse mais, os vizinhos um pouco). Só aparência; no celular (sem mouse) não faz nada.

const RAIO = 70;  // a partir desta distância (px) o ícone volta ao tamanho normal
const EXTRA = 0.5; // o ícone exatamente sob o mouse chega a 1,5x

// Escala do ícone conforme a distância vertical (px) entre o mouse e o centro dele.
export function escalaDoIcone(distancia) {
  return 1 + Math.max(0, 1 - Math.abs(distancia) / RAIO) * EXTRA;
}

export function ligarDock() {
  if (!matchMedia('(hover: hover) and (pointer: fine) and (min-width: 900px)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const nav = document.getElementById('navegacao');
  const icones = () => [...nav.querySelectorAll('a svg')];
  nav.addEventListener('mousemove', (e) => {
    for (const icone of icones()) {
      const r = icone.getBoundingClientRect();
      icone.style.transform = `scale(${escalaDoIcone(e.clientY - (r.top + r.height / 2)).toFixed(2)})`;
    }
  });
  nav.addEventListener('mouseleave', () => { for (const icone of icones()) icone.style.transform = ''; });
}
