// formulario.js — peças comuns aos formulários em <dialog> (Contas e cartões, Transações).
//
// Por quê: as duas telas têm o mesmo jeito de mostrar erros, travar o formulário enquanto
// salva e fechar ao tocar fora. Ficando aqui, uma correção vale para as duas.
// Cada função recebe o "dialogo" em que deve agir.

import { formatarReais } from './dinheiro.js';
import { mensagemDeErro } from './mensagens.js';
import { logoDoBanco } from './bancos.js';

const SEM_CONEXAO = mensagemDeErro({ message: 'Failed to fetch' });

// Cria um elemento com classe e texto (texto puro, seguro: nada vira código na página).
export function elemento(etiqueta, classe, texto) {
  const el = document.createElement(etiqueta);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

// Selo redondo com a logo do banco da conta (ou as iniciais do banco, se não tivermos a logo).
export function seloDaConta(conta) {
  const selo = elemento('span', 'selo');
  selo.title = conta.descricao;
  const logo = logoDoBanco(conta.banco);
  if (logo) {
    const img = elemento('img');
    img.src = logo;
    img.alt = '';
    selo.append(img);
  } else {
    selo.textContent = conta.banco.slice(0, 2).toUpperCase();
  }
  return selo;
}

// HTML de um campo com rótulo. "sufixo" diferencia campos de mesmo nome em grupos diferentes.
// O rótulo "flutua" (sobe quando o campo tem texto ou foco): o CSS descobre se está vazio pelo
// :placeholder-shown, que só funciona com um placeholder. Sem um de verdade, usamos um espaço.
export function campo(nome, rotulo, extras = '', sufixo = '') {
  const id = `campo-${nome}${sufixo ? '-' + sufixo : ''}`;
  const vazio = /placeholder=/.test(extras) ? '' : 'placeholder=" "';
  return `<div class="campo"><label for="${id}">${rotulo}</label>
    <input id="${id}" name="${nome}" ${vazio} ${extras}></div>`;
}

// -15025 → "-150,25" (o mesmo formato que a pessoa digitaria)
export function centavosParaCampo(centavos) {
  const texto = formatarReais(Math.abs(centavos)).replace(/^R\$\s/, '');
  return centavos < 0 ? `-${texto}` : texto;
}

// Falta de internet tem frase própria; regras do banco (raise exception) mostram a frase delas;
// o resto usa a frase da ação (salvar, excluir, carregar).
export function mensagemErro(error, padrao) {
  // P0001 = erro de um "raise exception" do nosso SQL: a frase já foi escrita para o Gustavo ler.
  if (error?.code === 'P0001') return error.message;
  return mensagemDeErro(error) === SEM_CONEXAO ? SEM_CONEXAO : padrao;
}

export function mostrarErroGeral(dialogo, texto) {
  const aviso = dialogo.querySelector('.erro-geral');
  aviso.textContent = texto;
  aviso.hidden = false;
}

// Mostra cada erro logo abaixo da linha do seu campo e leva o foco ao primeiro deles.
export function mostrarErrosDosCampos(dialogo, erros) {
  let primeiro = null;
  for (const [nome, texto] of Object.entries(erros)) {
    const entrada = [...dialogo.querySelectorAll(`[name="${nome}"]`)].find((e) => !e.closest('[hidden]'));
    if (!entrada) continue;
    const msg = elemento('p', 'msg-erro', texto);
    msg.id = `erro-${entrada.id}`;
    // aria-describedby liga a mensagem ao campo: o leitor de tela lê as duas juntas.
    entrada.setAttribute('aria-invalid', 'true');
    entrada.setAttribute('aria-describedby', msg.id);
    (entrada.closest('.linha2') || entrada.closest('.campo')).after(msg);
    primeiro ??= entrada; // ??= = "só atribui se ainda estiver vazio"
  }
  primeiro?.focus();
}

export function limparErros(dialogo) {
  dialogo.querySelectorAll('.msg-erro').forEach((m) => m.remove());
  dialogo.querySelectorAll('[aria-invalid]').forEach((e) => {
    e.removeAttribute('aria-invalid');
    e.removeAttribute('aria-describedby');
  });
  dialogo.querySelector('.erro-geral').hidden = true;
}

// Roda uma chamada ao banco com o formulário "travado": Salvar, Excluir e Cancelar ficam
// desligados e o formulário não fecha (nem com Esc) até a resposta chegar. Assim um toque
// duplo ou um Esc no meio do caminho não mistura uma resposta atrasada com outro formulário.
export async function enquantoEspera(dialogo, chamada) {
  const botoes = dialogo.querySelectorAll('.salvar, .excluir, .cancelar');
  botoes.forEach((b) => { b.disabled = true; });
  dialogo.dataset.ocupado = 'sim';
  try {
    return await chamada();
  } finally {
    // finally roda sempre, deu certo ou não (como o finally do Python)
    botoes.forEach((b) => { b.disabled = false; });
    delete dialogo.dataset.ocupado;
  }
}

// Cancelar, toque no fundo escuro, Esc e o Voltar do Android fecham — menos enquanto salva.
export function ligarFechamento(dialogo) {
  dialogo.querySelector('.cancelar').addEventListener('click', () => dialogo.close());
  dialogo.addEventListener('click', (evento) => {
    if (evento.target === dialogo && !dialogo.dataset.ocupado) dialogo.close();
  });
  // "cancel" = o navegador vai fechar pelo Esc ou pelo Voltar; impedimos enquanto salva.
  dialogo.addEventListener('cancel', (evento) => {
    if (dialogo.dataset.ocupado) evento.preventDefault();
  });
}

// O Salvar deu certo? Vale para a resposta do Supabase ({ error }) e para quem devolve o próprio erro (orçamento).
export const salvouComSucesso = (resultado) => !(resultado && (resultado.error || typeof resultado.message === 'string'));

// Igual a enquantoEspera, mas para SALVAR: o botão mostra um carregando enquanto grava e, se deu certo, um ✓
// verde por ~0,6 s antes de a função devolver (e o formulário fechar). Se deu erro, volta ao normal na hora.
// Quem desenha o carregando e o ✓ é o CSS (classes "salvando" e "salvo" em .salvar).
export async function enquantoSalva(dialogo, chamada) {
  const botao = dialogo.querySelector('.salvar');
  botao?.classList.add('salvando');
  try {
    return await enquantoEspera(dialogo, async () => {
      const resultado = await chamada();
      if (botao && salvouComSucesso(resultado)) {
        botao.classList.replace('salvando', 'salvo');
        await new Promise((fim) => setTimeout(fim, 650));
      }
      return resultado;
    });
  } finally {
    botao?.classList.remove('salvando', 'salvo');
  }
}
