// app.js — liga as peças do app: login, troca de tela e o menu do botão do meio.
//
// Por quê: o index.html é só a casca. Este arquivo decide se mostra o login ou o app,
// o que aparece dentro de <main id="tela"> e reage aos toques na navegação.
//
// "document.getElementById" pega um elemento do HTML pelo id — é a ponte entre o JS e a página.

import { telaDaRota } from './rotas.js';
import { NOME_EXIBIDO } from './config.js';
import { banco } from './supabase.js';
import { entrar, sair, aoMudarSessao } from './login.js';
import { sessaoMudou } from './sessao.js';
import { desenharContas } from './contas.js';
import { desenharTransacoes } from './transacoes.js';
import { desenharInicio } from './inicio.js';
import { desenharMetas } from './metas.js';
import { desenharInvestimentos } from './investimentos.js';
import { desenharNotificacoes } from './notificacoes.js';
import { ligarFade } from './fade.js';
import { ligarOndulacao } from './ondulacao.js';
import { ligarArrastarValor } from './arrastar-valor.js';
import { ligarRealce } from './realce.js';
import { carregarIcones, desenharCategorias } from './categorias.js';
import { ligarDeslizante } from './deslizante.js';
import { ligarProgressoDeRolagem } from './progresso-rolagem.js';
import { ligarDock } from './dock.js';
import { ligarReflexo } from './reflexo.js';
import { revelarTitulo } from './titulo.js';
import { ligarValoresOcultos } from './valores-ocultos.js';

// Usuário logado agora (ou null). Guardado aqui para a tela de Perfil mostrar o e-mail.
// Começa undefined ("ainda não sei") até o Supabase responder pela primeira vez.
let usuario;

const casca = document.getElementById('casca');
const secaoLogin = document.getElementById('login');
const formLogin = document.getElementById('form-login');
const erroLogin = document.getElementById('login-erro');
const botaoEntrar = document.getElementById('login-botao');
const tela = document.getElementById('tela');
ligarFade(); // itens de lista entram com fade (fade.js)
ligarOndulacao(); // onda no ponto tocado dos botões (ondulacao.js)
ligarArrastarValor(); // arrastar o dedo ajusta o valor dos campos de dinheiro (arrastar-valor.js)
ligarRealce(); // no computador, um realce desliza entre os cartões (realce.js)
ligarProgressoDeRolagem(); // linha no topo que enche ao rolar (progresso-rolagem.js)
ligarValoresOcultos(); // "ocultar saldo" borra os valores de todas as telas (valores-ocultos.js)
ligarReflexo(); // um brilho segue o dedo/mouse nos cartões de banco (reflexo.js)
ligarDock(); // no computador, os ícones do menu lateral crescem perto do mouse (dock.js)
const botaoMenu = document.getElementById('botao-menu');
const popup = document.getElementById('popup-areas');
const veu = document.getElementById('veu');

// Título de cada tela. Um "objeto" do JS funciona como um dicionário do Python.
const TITULOS = {
  inicio: 'Início',
  transacoes: 'Transações',
  contas: 'Contas e cartões',
  metas: 'Metas',
  investimentos: 'Investimentos',
  perfil: 'Perfil',
};

// Desenha a tela pedida e marca o item certo na navegação.
function mostrarTela(nome) {
  if (nome === 'inicio') {
    desenharInicio(tela); // tela própria (javascript/inicio.js)
  } else if (nome === 'investimentos') {
    desenharInvestimentos(tela); // tela própria (javascript/investimentos.js)
  } else if (nome === 'metas') {
    desenharMetas(tela); // tela própria (javascript/metas.js)
  } else if (nome === 'contas') {
    desenharContas(tela); // tela própria (javascript/contas.js)
  } else if (nome === 'transacoes') {
    desenharTransacoes(tela); // tela própria (javascript/transacoes.js)
  } else if (nome === 'perfil') {
    tela.innerHTML = `
      <h1 class="titulo-grande">Perfil</h1>
      <div class="ficha"><small>Nome</small><span>${NOME_EXIBIDO}</span></div>
      <div class="ficha"><small>E-mail</small><span id="perfil-email"></span></div>
      <div class="segmento" role="group" aria-label="Seção do Perfil">
        <button type="button" aria-pressed="true" data-aba="perfil-notificacoes">Notificações</button>
        <button type="button" aria-pressed="false" data-aba="perfil-categorias">Categorias</button>
      </div>
      <section class="bloco" id="perfil-notificacoes" aria-label="Notificações"></section>
      <section class="bloco" id="perfil-categorias" aria-label="Categorias" hidden></section>
      <button id="botao-sair" class="botao-secundario" type="button">Sair da conta</button>`;
    desenharNotificacoes(document.getElementById('perfil-notificacoes'));
    // Abas: mostra uma seção por vez. A de categorias só é desenhada na primeira vez que é aberta.
    const abas = tela.querySelector('.segmento');
    ligarDeslizante(abas);
    let categoriasDesenhadas = false;
    for (const botao of abas.querySelectorAll('button')) {
      botao.addEventListener('click', () => {
        for (const outro of abas.querySelectorAll('button')) {
          outro.setAttribute('aria-pressed', String(outro === botao));
          document.getElementById(outro.dataset.aba).hidden = outro !== botao;
        }
        if (botao.dataset.aba === 'perfil-categorias' && !categoriasDesenhadas) {
          categoriasDesenhadas = true;
          desenharCategorias(document.getElementById('perfil-categorias'));
        }
      });
    }
    // textContent (e não innerHTML) para o texto nunca ser interpretado como HTML.
    document.getElementById('perfil-email').textContent = usuario ? usuario.email : '';
    document.getElementById('botao-sair').addEventListener('click', sair);
  } else {
    // Crases (`...`) criam texto com ${variáveis} dentro — como as f-strings do Python.
    tela.innerHTML = `
      <h1 class="titulo-grande">${TITULOS[nome]}</h1>
      <div class="em-breve"><strong>Em breve</strong>Esta área é construída numa próxima etapa.</div>`;
  }

  // aria-current="page" diz ao leitor de tela (e ao CSS) qual é a tela atual.
  document.querySelectorAll('[data-tela]').forEach((link) => {
    if (link.dataset.tela === nome) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  revelarTitulo(tela.querySelector('.titulo-grande')); // o título entra letra por letra (titulo.js)
  document.title = `${TITULOS[nome]} · Finanças`;
  fecharMenu();
}

// --- Menu do botão do meio (só aparece no celular) ---

function abrirMenu() {
  popup.classList.add('aberto');
  veu.hidden = false;
  botaoMenu.setAttribute('aria-expanded', 'true');
  botaoMenu.setAttribute('aria-label', 'Fechar menu');
}

function fecharMenu() {
  popup.classList.remove('aberto');
  veu.hidden = true;
  botaoMenu.setAttribute('aria-expanded', 'false');
  botaoMenu.setAttribute('aria-label', 'Abrir menu');
}

botaoMenu.addEventListener('click', () => {
  if (popup.classList.contains('aberto')) fecharMenu();
  else abrirMenu();
});
veu.addEventListener('click', fecharMenu);
// Tocar na área que já está aberta não muda o "#", então fechamos o menu aqui também.
popup.addEventListener('click', (evento) => {
  if (evento.target.closest('a')) fecharMenu();
});
document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape') fecharMenu();
});

// --- Login ---

function mostrarErroLogin(texto) {
  erroLogin.textContent = texto;
  erroLogin.hidden = false;
}

// Mostra o login ou a casca, conforme haja alguém logado.
function aplicarSessao(novoUsuario) {
  // Renovação do login ou app voltando para a frente: nada a redesenhar.
  if (!sessaoMudou(usuario, novoUsuario)) {
    usuario = novoUsuario;
    return;
  }
  usuario = novoUsuario;
  secaoLogin.hidden = Boolean(usuario);
  casca.hidden = !usuario;
  // O "#" da URL é mantido durante o login, então um link direto (ex.: #metas)
  // abre a tela certa logo depois de entrar.
  if (usuario) { carregarIcones(true); mostrarTela(telaDaRota(location.hash)); } // ícones das categorias ficam em cache para as listas
}

// "submit" dispara ao tocar em Entrar ou apertar Enter num dos campos.
formLogin.addEventListener('submit', async (evento) => {
  evento.preventDefault(); // impede o navegador de recarregar a página (comportamento padrão de formulário)
  if (botaoEntrar.disabled) return; // já há uma tentativa em andamento (toque duplo)

  const email = formLogin.email.value.trim();
  const senha = formLogin.senha.value;
  if (!email || !senha) return mostrarErroLogin('Preencha o e-mail e a senha.');

  botaoEntrar.disabled = true;
  botaoEntrar.textContent = 'Entrando…';
  erroLogin.hidden = true;

  const erro = await entrar(email, senha);

  botaoEntrar.disabled = false;
  botaoEntrar.textContent = 'Entrar';
  if (erro) mostrarErroLogin(erro);
  else formLogin.senha.value = ''; // não deixa a senha no campo depois de entrar
});

// --- Início ---

document.getElementById('ola').textContent = `Olá, ${NOME_EXIBIDO}`;

// "hashchange" dispara sempre que o "#" da URL muda (ex.: ao tocar num link da navegação).
window.addEventListener('hashchange', () => {
  if (usuario) mostrarTela(telaDaRota(location.hash));
});

// Registra o service worker (sw.js), que deixa o app instalável e abrindo sem internet.
// "in navigator" confere se o navegador sabe fazer isso antes de tentar.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');

if (banco) {
  // O Supabase avisa já na abertura se há sessão guardada, e depois a cada entrada/saída.
  aoMudarSessao(aplicarSessao);
} else {
  // Sem conexão com o Supabase: mostra o login com um aviso, em vez de uma tela em branco.
  aplicarSessao(null);
  botaoEntrar.disabled = true;
  mostrarErroLogin(window.supabase
    ? 'O app ainda não foi configurado: preencha javascript/config.js (veja docs/COMO-CONFIGURAR.md).'
    : 'Sem conexão com a internet. Conecte-se e recarregue a página.');
}
