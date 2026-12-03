// segurar.js — "segurar para confirmar": um botão que só age depois de ficar pressionado por ~1 segundo.
//
// Por quê: excluir é sem volta, e a caixa "OK / Cancelar" do navegador é fácil de tocar sem querer no
// celular. Aqui a pessoa precisa SEGURAR; o botão vai enchendo e, se ela soltar antes do fim, nada acontece.
// Funciona com dedo, mouse e teclado (segurar Enter ou Espaço). Para quem usa leitor de tela (que ativa o
// botão com um "clique" sem segurar), cai na caixa de confirmação de sempre, então ninguém fica sem caminho.
//
// A conta do progresso (progressoDoSegurar) é pura e testada no Node; ligarSegurar mexe na página.

import { elemento } from './formulario.js';

// De 0 a 1: quanto do tempo já passou. Nunca passa de 1 nem fica abaixo de 0.
export function progressoDoSegurar(decorrido, duracao) {
  if (duracao <= 0) return 1;
  return Math.min(Math.max(decorrido / duracao, 0), 1);
}

// Transforma "botao" num botão de segurar. aoConfirmar roda quando o botão enche (pode ser assíncrona).
// opcoes: rotulo = texto do botão; mensagem = função que devolve a pergunta da caixa de confirmação
// (usada só no caminho do leitor de tela); duracao em milissegundos.
export function ligarSegurar(botao, aoConfirmar, { rotulo, mensagem, duracao = 1100 }) {
  botao.classList.add('segurar');
  botao.textContent = '';
  const enchimento = elemento('span', 'segurar-fill');
  const texto = elemento('span', 'segurar-texto', rotulo);
  botao.append(enchimento, texto);
  botao.setAttribute('aria-label', `${rotulo} (segure por um segundo)`);

  let quadro = null;
  let inicio = 0;
  const pintar = (k) => {
    enchimento.style.width = `${k * 100}%`;
    botao.classList.toggle('segurar-cheio', k > 0.5); // o texto muda de cor quando o enchimento passa dele
  };
  const reiniciar = () => { pintar(0); texto.textContent = rotulo; };

  function comecar() {
    if (quadro !== null || botao.disabled) return;
    inicio = performance.now();
    texto.textContent = 'Segurando…';
    const passo = (agora) => {
      const k = progressoDoSegurar(agora - inicio, duracao);
      pintar(k);
      if (k < 1) { quadro = requestAnimationFrame(passo); return; }
      quadro = null;
      texto.textContent = 'Aguarde…';
      Promise.resolve(aoConfirmar()).finally(reiniciar); // se der erro, o botão volta ao começo
    };
    quadro = requestAnimationFrame(passo);
  }
  function cancelar() {
    if (quadro === null) return;
    cancelAnimationFrame(quadro);
    quadro = null;
    reiniciar();
  }

  botao.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    botao.setPointerCapture?.(e.pointerId); // continua valendo mesmo se o dedo escorregar um pouco
    comecar();
  });
  botao.addEventListener('pointerup', cancelar);
  botao.addEventListener('pointercancel', cancelar);
  botao.addEventListener('blur', cancelar);
  botao.addEventListener('contextmenu', (e) => e.preventDefault()); // o menu do "toque longo" não pode abrir
  botao.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat) comecar();
  });
  botao.addEventListener('keyup', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    cancelar();
  });
  // "click" com detail 0 = ativado sem toque nem tecla (leitor de tela, controle por voz): confirma na caixa de sempre.
  botao.addEventListener('click', (e) => {
    if (e.detail === 0 && confirm(mensagem())) aoConfirmar();
  });
}
