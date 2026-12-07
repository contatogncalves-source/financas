// ocultar-saldo.js — o botão de olho do saldo no Início: esconde os valores (viram "R$ ••••••") com as letras
// embaralhando, e mostra de novo da mesma forma. A escolha fica guardada neste aparelho (localStorage).
//
// Por quê assim: o número real continua sendo atualizado normalmente (contagem.js escreve nele); quem
// aparece no lugar é uma "máscara" ao lado. Assim nada do resto do Início precisa saber do olho.
// quadroEmbaralhado é pura e testada no Node; ligarOcultarSaldo mexe na página.

import { elemento } from './formulario.js';

export const MASCARA = 'R$ ••••••';
const CHAVE = 'saldoOculto';
const QUADROS = 14;
const PASSO_MS = 35;

// Um "quadro" da animação: as `resolvidos` primeiras posições já estão no texto final; nas outras, os
// dígitos (e as bolinhas) mostram um dígito sorteado. "R$", espaço, ponto e vírgula nunca mudam.
export function quadroEmbaralhado(destino, resolvidos, aleatorio = Math.random) {
  return [...destino].map((c, i) => {
    const variavel = (c >= '0' && c <= '9') || c === '•';
    return i < resolvidos || !variavel ? c : String(Math.floor(aleatorio() * 10));
  }).join('');
}

const olhoAberto = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const olhoFechado = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.6 7.6A17 17 0 0 0 2 12s3.5 6 10 6a9.8 9.8 0 0 0 4.2-.9M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

// `area` = o bloco do saldo; `alvos` = os elementos com valores (hoje e "Saldo em").
export function ligarOcultarSaldo(area, alvos) {
  const botao = elemento('button', 'olho-saldo');
  botao.type = 'button';
  area.append(botao);
  const mascaras = alvos.map((alvo) => {
    const mascara = alvo.cloneNode(false);
    mascara.removeAttribute('id');
    mascara.classList.add('mascara');
    mascara.setAttribute('aria-hidden', 'true');
    mascara.hidden = true;
    mascara.textContent = MASCARA;
    alvo.after(mascara);
    return mascara;
  });
  const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function embaralhar(mascara, destino, aoFim) {
    clearInterval(mascara._anim);
    if (semMovimento()) { mascara.textContent = destino; return aoFim(); }
    let quadro = 0;
    mascara._anim = setInterval(() => {
      quadro += 1;
      mascara.textContent = quadroEmbaralhado(destino, Math.round((quadro / QUADROS) * destino.length));
      if (quadro >= QUADROS) { clearInterval(mascara._anim); mascara.textContent = destino; aoFim(); }
    }, PASSO_MS);
  }

  function aplicar(oculto) {
    botao.innerHTML = oculto ? olhoFechado : olhoAberto;
    botao.setAttribute('aria-pressed', String(oculto));
    botao.setAttribute('aria-label', oculto ? 'Mostrar saldo' : 'Ocultar saldo');
    alvos.forEach((alvo, i) => {
      const mascara = mascaras[i];
      if (oculto) {
        alvo.hidden = true;
        mascara.hidden = false;
        embaralhar(mascara, MASCARA, () => {});
      } else {
        mascara.hidden = false;
        alvo.hidden = true;
        embaralhar(mascara, alvo.textContent, () => { mascara.hidden = true; alvo.hidden = false; });
      }
    });
  }

  const guardado = () => { try { return localStorage.getItem(CHAVE) === '1'; } catch { return false; } };
  let oculto = guardado();
  if (oculto) { // já começa escondido, sem animação
    alvos.forEach((alvo, i) => { alvo.hidden = true; mascaras[i].hidden = false; });
  }
  botao.innerHTML = oculto ? olhoFechado : olhoAberto;
  botao.setAttribute('aria-pressed', String(oculto));
  botao.setAttribute('aria-label', oculto ? 'Mostrar saldo' : 'Ocultar saldo');
  botao.addEventListener('click', () => {
    oculto = !oculto;
    try { localStorage.setItem(CHAVE, oculto ? '1' : '0'); } catch { /* sem armazenamento: só não lembra */ }
    aplicar(oculto);
  });
}
