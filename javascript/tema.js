// tema.js — o tema do app: "escuro" (padrão) ou "rosa" (escuro com rosa bem claro). A escolha fica neste aparelho (localStorage).
//
// Como funciona: a escolha vira o atributo data-tema no <html>; o estilo.css (seção "Tema rosa") troca as variáveis
// de cor. Um script curto no <head> do index.html aplica o tema salvo antes da tela aparecer (sem piscar o escuro).

const CHAVE = 'tema';
const COR_DA_BARRA = { escuro: '#090909', rosa: '#0c0809' }; // <meta name="theme-color">: a barra do sistema no celular

// Qualquer valor que não seja um tema conhecido vira o escuro.
export function temaValido(valor) {
  return valor === 'rosa' ? 'rosa' : 'escuro';
}

export function temaSalvo() {
  try { return temaValido(localStorage.getItem(CHAVE)); } catch { return 'escuro'; }
}

export function aplicarTema(nome) {
  const tema = temaValido(nome);
  document.documentElement.dataset.tema = tema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COR_DA_BARRA[tema]);
  try { localStorage.setItem(CHAVE, tema); } catch { /* sem armazenamento: só não lembra */ }
}
