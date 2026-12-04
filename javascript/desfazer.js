// desfazer.js — "Desfazer" depois de excluir: a exclusão de verdade só acontece depois de ~5 segundos, e um
// aviso com o botão Desfazer fica na tela nesse tempo. O contorno do botão queima como um pavio (CSS) e esse
// mesmo pavio é o relógio: quando ele acaba, a exclusão é concluída; encostar no botão para o pavio.
//
// Por quê assim: o banco não tem "lixeira". Adiar a exclusão é o jeito mais seguro de oferecer o desfazer: se a
// pessoa tocar em Desfazer, nada foi apagado e a linha só volta para a tela. Para nunca ficar pendente, a
// exclusão é concluída na hora ao trocar de tela, minimizar o app ou fazer outra exclusão. (Se o app for
// fechado à força no meio do caminho, a exclusão pode não acontecer: o item volta na próxima abertura, o que
// é o lado seguro do erro.)
// criarPendente é a regra pura (uma pendente por vez), testada no Node; avisarExclusao mexe na página.

import { elemento } from './formulario.js';

// A fila de uma exclusão pendente. item = { aoExcluir, aoDesfazer }.
export function criarPendente() {
  let atual = null;
  return {
    // Uma nova exclusão conclui a anterior na hora: só a última pode ser desfeita.
    agendar(item) {
      const anterior = atual;
      atual = item;
      if (anterior) anterior.aoExcluir();
    },
    concluir() {
      const a = atual;
      atual = null;
      if (a) a.aoExcluir();
      return Boolean(a);
    },
    desfazer() {
      const a = atual;
      atual = null;
      if (a) a.aoDesfazer();
    },
  };
}

const SVG = 'http://www.w3.org/2000/svg';
const pendente = criarPendente();
let aviso = null; // o aviso na tela (ou null)

function tirarAviso() {
  aviso?.remove();
  aviso = null;
}

function concluirAgora() {
  if (pendente.concluir()) tirarAviso();
}

// Sai do app, troca de tela: conclui a exclusão (ver comentário no topo). Ligado só na primeira exclusão
// (assim este arquivo também pode ser carregado no Node, nos testes, onde não existe "window").
let ligado = false;
function ligarSaidas() {
  if (ligado) return;
  ligado = true;
  window.addEventListener('hashchange', concluirAgora);
  window.addEventListener('pagehide', concluirAgora);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') concluirAgora(); });
}

// Mostra o aviso e agenda a exclusão. texto = "Compra excluída". aoExcluir roda quando o pavio acaba (ou ao
// trocar de tela...); aoDesfazer roda se a pessoa tocar em Desfazer (a tela deve mostrar o item de novo).
export function avisarExclusao({ texto, aoExcluir, aoDesfazer }) {
  ligarSaidas();
  tirarAviso();
  pendente.agendar({ aoExcluir, aoDesfazer });

  aviso = elemento('div', 'aviso-desfazer');
  aviso.setAttribute('role', 'status'); // o leitor de tela anuncia "Compra excluída"
  const botao = elemento('button', 'desfazer');
  botao.type = 'button';
  // O pavio: um retângulo arredondado desenhado em volta do botão, que vai sumindo (stroke-dashoffset).
  const desenho = document.createElementNS(SVG, 'svg');
  desenho.setAttribute('viewBox', '0 0 104 38');
  desenho.setAttribute('preserveAspectRatio', 'none');
  desenho.setAttribute('aria-hidden', 'true');
  const base = document.createElementNS(SVG, 'rect');
  const fio = document.createElementNS(SVG, 'rect');
  for (const [r, classe] of [[base, 'base'], [fio, 'fio']]) {
    for (const [k, v] of Object.entries({ x: 1, y: 1, width: 102, height: 36, rx: 18, pathLength: 1 })) r.setAttribute(k, v);
    r.setAttribute('class', classe);
    desenho.append(r);
  }
  botao.append(desenho, elemento('span', '', 'Desfazer'));
  botao.addEventListener('click', () => { pendente.desfazer(); tirarAviso(); });
  fio.addEventListener('animationend', concluirAgora); // o pavio acabou: exclui de verdade
  aviso.append(elemento('span', 'aviso-texto', texto), botao);
  document.body.append(aviso);
}
