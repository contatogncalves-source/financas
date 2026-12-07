// inicio.js — a tela de Início: saldo hoje e numa data, cartões com a fatura, últimas transações,
// resumo de um mês e o gráfico "Saiu por categoria".
//
// Por quê assim: os números vêm prontos das funções SQL (sql/05_inicio.sql): o banco soma tudo
// e devolve só o resultado, então nada depende do limite de 1000 linhas do Supabase. Esta tela
// só pede e desenha. Cada bloco carrega e mostra o próprio erro: se o resumo falhar, o saldo
// continua aparecendo.
// O gráfico usa o Chart.js, carregado pelo <script> do index.html (fica em window.Chart).
//
// Regra de segurança: textos do banco (títulos, categorias) entram com textContent, nunca innerHTML.

import { banco } from './supabase.js';
import { formatarReais } from './dinheiro.js';
import { agora, deDataHora, intervaloDoDia, FUSO_FIXO } from './datas.js';
import { cobrarAssinaturas } from './assinaturas.js';
import { faixaDaFatura } from './faturas.js';
import { itemDaTransacao } from './transacoes.js';
import { logoDoBanco, corDoBanco } from './bancos.js';
import { elemento, mensagemErro } from './formulario.js';
import { esqueleto } from './esqueleto.js';
import { desenharOrcamento } from './orcamento.js';
import { animarNumero } from './contagem.js';
import { mesVizinho, ultimoDiaDoMes, juntarOutras, temPrevisao } from './inicio-regras.js';
import { limitesDoMes, linhasDoOrcamento } from './orcamento-regras.js';
import { avisosDeFaturas, avisosDoOrcamento } from './avisos-inicio-regras.js';
import { mostrarFrases } from './frase-gira.js';
import { ligarOcultarSaldo } from './ocultar-saldo.js';

const AVISO_PREVISAO = 'Inclui faturas e assinaturas previstas.';
const FALHA = 'Não foi possível carregar. Tente de novo.';

let tela;
// Frases que giram no topo: vêm de duas buscas diferentes (cartões e mês); cada uma guarda as suas.
let frasesDeFaturas = [];
let frasesDoOrcamento = [];
const atualizarFrases = () => {
  const secao = tela.querySelector('#inicio-frases');
  if (secao) mostrarFrases(secao, [...frasesDeFaturas, ...frasesDoOrcamento]);
};
let mesResumo;        // 'AAAA-MM' mostrado no resumo
let pedidoMes = 0;    // respostas atrasadas de um mês anterior são descartadas
let pedidoSaldoEm = 0;
let grafico = null;   // o gráfico atual (o Chart.js pede para destruir antes de desenhar outro)

export async function desenharInicio(alvo) {
  tela = alvo;
  mesResumo = agora().mes;
  tela.innerHTML = `
    <h1 class="titulo-grande">Início</h1>
    <section class="frase-gira" id="inicio-frases" aria-label="Avisos" hidden></section>
    <div class="inicio">
      <div class="inicio-coluna">
        <section class="bloco" id="inicio-saldo" aria-label="Saldo"></section>
        <section id="inicio-cartoes" aria-label="Cartões de crédito"></section>
        <section class="bloco" id="inicio-ultimas" aria-label="Últimas transações"></section>
      </div>
      <div class="inicio-coluna">
        <section class="bloco" id="inicio-mes" aria-label="Resumo do mês"></section>
        <section class="bloco" id="inicio-orcamento" aria-label="Orçamento"></section>
        <section class="bloco" id="inicio-grafico" aria-label="Saiu por categoria"></section>
      </div>
    </div>`;
  desenharSaldo();
  desenharMes();
  // As assinaturas lançam as cobranças que faltam antes de ler saldo, cartões e transações.
  await cobrarAssinaturas();
  carregarSaldoHoje();
  carregarSaldoEm();
  carregarCartoesEUltimas();
  carregarMes();
}

// Redesenha tudo depois de um pagamento de fatura (a faixa do cartão chama isto).
function recarregar() {
  if (tela?.isConnected) desenharInicio(tela);
}

// "Tentar de novo" dentro de um bloco que falhou.
function mostrarFalha(area, error, tentarDeNovo) {
  area.textContent = '';
  const botao = elemento('button', 'botao-secundario', 'Tentar de novo');
  botao.type = 'button';
  botao.addEventListener('click', tentarDeNovo);
  area.append(elemento('p', 'login-erro', mensagemErro(error, FALHA)), botao);
}

// ---------- 1) Saldo hoje e Saldo em [data] ----------

function desenharSaldo() {
  const area = tela.querySelector('#inicio-saldo');
  area.innerHTML = `
    <h2>Saldo hoje</h2>
    <p class="saldo" id="saldo-hoje">…</p>
    <div class="saldo-em">
      <label for="saldo-data">Saldo em</label>
      <input id="saldo-data" type="date">
      <strong id="saldo-em-valor">…</strong>
    </div>
    <p class="previsao" id="saldo-previsao" hidden>${AVISO_PREVISAO}</p>`;
  const campoData = area.querySelector('#saldo-data');
  campoData.value = ultimoDiaDoMes(agora().mes); // começa no fim do mês corrente
  // "change" dispara quando a data escolhida muda (no celular, ao fechar o calendário).
  campoData.addEventListener('change', carregarSaldoEm);
  ligarOcultarSaldo(area, [area.querySelector('#saldo-hoje'), area.querySelector('#saldo-em-valor')]); // olho: esconde os valores
}

async function carregarSaldoHoje() {
  const alvo = tela.querySelector('#saldo-hoje');
  // Sem limite: o banco usa o próprio relógio (um celular adiantado não vira "futuro").
  const { data, error } = await banco.rpc('saldo_ate');
  if (!alvo.isConnected) return;
  if (error) alvo.textContent = '—';
  else animarNumero(alvo, data, saldoTexto); // o número sobe até o valor (contagem.js)
  if (error) mostrarAvisoSaldo(error);
}

async function carregarSaldoEm() {
  const area = tela.querySelector('#inicio-saldo');
  const dia = area.querySelector('#saldo-data').value;
  const valor = area.querySelector('#saldo-em-valor');
  const aviso = area.querySelector('#saldo-previsao');
  if (!dia) { valor.textContent = '—'; aviso.hidden = true; return; } // campo apagado: não consulta
  const pedido = ++pedidoSaldoEm;
  valor.textContent = '…';
  // O dia inteiro entra: o limite é a meia-noite do dia seguinte.
  const { data, error } = await banco.rpc('saldo_ate', { limite: intervaloDoDia(dia).fim });
  if (pedido !== pedidoSaldoEm || !valor.isConnected) return;
  if (error) { valor.textContent = '—'; aviso.hidden = true; return mostrarAvisoSaldo(error); }
  area.querySelector('.login-erro')?.remove();
  animarNumero(valor, data, saldoTexto);
  aviso.hidden = !temPrevisao(dia, agora().data);
}

// Erro no saldo: a frase aparece embaixo do bloco (ex.: "Escolha uma data mais próxima.").
function mostrarAvisoSaldo(error) {
  const area = tela.querySelector('#inicio-saldo');
  area.querySelector('.login-erro')?.remove();
  area.append(elemento('p', 'login-erro', mensagemErro(error, FALHA)));
}

// ---------- 2) Cartões com a fatura e 3) últimas transações ----------

async function carregarCartoesEUltimas() {
  const areaCartoes = tela.querySelector('#inicio-cartoes');
  const areaUltimas = tela.querySelector('#inicio-ultimas');
  areaUltimas.innerHTML = '<h2>Últimas transações</h2>';
  areaUltimas.append(esqueleto(3));
  // Promise.all = faz os 3 pedidos ao mesmo tempo e espera todos.
  const [contas, faturas, ultimas] = await Promise.all([
    banco.from('contas').select('*').order('criado_em'),
    banco.from('faturas').select('*'),
    // As 5 mais recentes até agora (as de data futura ficariam sempre no topo).
    banco.from('lancamentos').select('*').lte('data_hora', new Date().toISOString())
      .order('data_hora', { ascending: false }).limit(5),
  ]);
  if (!areaUltimas.isConnected) return;
  const error = contas.error || faturas.error;
  if (error) {
    mostrarFalha(areaCartoes, error, carregarCartoesEUltimas);
  } else {
    desenharCartoes(areaCartoes, contas.data, faturas.data);
    frasesDeFaturas = avisosDeFaturas(contas.data.filter((c) => c.tipo === 'credito'), faturas.data, agora().data);
    atualizarFrases();
  }
  if (ultimas.error || contas.error) {
    mostrarFalha(areaUltimas, ultimas.error || contas.error, carregarCartoesEUltimas);
  } else {
    desenharUltimas(areaUltimas, ultimas.data, contas.data);
  }
}

function desenharCartoes(area, contas, faturas) {
  area.textContent = '';
  const cartoes = contas.filter((c) => c.tipo === 'credito');
  const correntes = contas.filter((c) => c.tipo === 'corrente');
  if (!cartoes.length) {
    const link = elemento('a', 'faixa-fatura', '');
    link.href = '#contas';
    link.append(elemento('span', '', 'Cadastre um cartão em Contas'), elemento('span', '', '›'));
    area.append(link);
    return;
  }

  const carrossel = elemento('div', 'carrossel');
  for (const c of cartoes) carrossel.append(desenhoDoCartao(c));
  // Em vez de bolinhas, um botão por cartão (logo do banco) lado a lado: serve de indicador e, no computador
  // (sem deslizar com o dedo), de jeito de trocar de cartão.
  const bolinhas = elemento('div', 'seletor-cartoes');
  bolinhas.hidden = cartoes.length < 2; // um cartão só: nada para passar
  cartoes.forEach((c, i) => {
    const botao = elemento('button');
    botao.type = 'button';
    botao.setAttribute('aria-label', c.descricao);
    const logo = logoDoBanco(c.banco);
    if (logo) {
      const img = elemento('img');
      img.src = logo;
      img.alt = '';
      botao.append(img);
    } else {
      botao.textContent = c.banco.slice(0, 1);
    }
    botao.addEventListener('click', () => carrossel.scrollTo({ left: i * carrossel.clientWidth, behavior: 'smooth' }));
    bolinhas.append(botao);
  });
  const lugarDaFaixa = elemento('div');
  area.append(carrossel, bolinhas, lugarDaFaixa);

  // Mostra a faixa da fatura do cartão número i e marca a bolinha dele.
  let atual = -1;
  function mostrarCartao(i) {
    if (i === atual) return;
    atual = i;
    [...bolinhas.children].forEach((b, n) => b.toggleAttribute('aria-current', n === i));
    const c = cartoes[i];
    lugarDaFaixa.replaceChildren(faixaDaFatura(c, faturas.filter((f) => f.cartao_id === c.id), correntes, recarregar));
  }
  // Ao rolar, o cartão à vista é o que ocupa a posição (cada um tem a largura do carrossel).
  carrossel.addEventListener('scroll', () => {
    mostrarCartao(Math.round(carrossel.scrollLeft / carrossel.clientWidth));
  });
  mostrarCartao(0);
}

function desenhoDoCartao(c) {
  const cartao = elemento('div', 'cartao-cc');
  const [principal, escura, clara] = corDoBanco(c.banco);
  cartao.style.cssText = `--cor1:${principal};--cor2:${escura};--cor3:${clara}`; // o fundo (estilo.css) lê estas três
  const topo = elemento('div', 'linha');
  topo.append(elemento('span', '', c.descricao));
  const logo = logoDoBanco(c.banco);
  if (logo) {
    const img = elemento('img');
    img.src = logo;
    img.alt = c.banco;
    topo.append(img);
  } else {
    topo.append(elemento('small', '', c.banco));
  }
  const baixo = elemento('div', 'linha');
  baixo.append(elemento('small', '', c.titular), elemento('small', '', `${c.bandeira} · ${c.validade}`));
  cartao.append(topo, elemento('div', 'numero', `•••• ${c.ultimos_digitos}`), baixo);
  return cartao;
}

function desenharUltimas(area, ultimas, contas) {
  area.innerHTML = '<h2>Últimas transações</h2>';
  if (!ultimas.length) {
    area.append(elemento('p', 'vazio-mini', 'Nenhuma transação ainda.'));
    return;
  }
  const porId = Object.fromEntries(contas.map((c) => [c.id, c]));
  for (const t of ultimas) {
    const { data, hora } = deDataHora(t.data_hora);
    // No Início a hora vem com o dia ("29/11 09:05"); tocar leva para Transações.
    const item = itemDaTransacao(t, porId[t.conta_id], `${data.slice(8)}/${data.slice(5, 7)} ${hora}`);
    item.addEventListener('click', () => { location.hash = '#transacoes'; });
    area.append(item);
  }
  const todas = elemento('a', 'ver-todas', 'Ver todas ›');
  todas.href = '#transacoes';
  area.append(todas);
}

// ---------- 4) Resumo do mês e 5) gráfico ----------

const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: FUSO_FIXO });
// '2026-12' → "dezembro 2026"
const nomeDoMes = (mes) => formatoMes.format(new Date(`${mes}-15T12:00:00-03:00`)).replace(' de ', ' ');

// "+ R$ 10,00" / "− R$ 10,00";   = espaço que não quebra a linha entre o sinal e o valor.
const comSinal = (centavos) =>
  `${centavos > 0 ? '+ ' : centavos < 0 ? '− ' : ''}${formatarReais(Math.abs(centavos))}`;
// Saldo: sem "+", mas negativo com o mesmo "−" do resto do app.
const saldoTexto = (centavos) => (centavos < 0 ? comSinal(centavos) : formatarReais(centavos));

function desenharMes() {
  const area = tela.querySelector('#inicio-mes');
  area.innerHTML = `
    <div class="navega">
      <button type="button" id="mes-anterior" aria-label="Mês anterior">‹</button>
      <h2 class="mes" id="mes-nome"></h2>
      <button type="button" id="mes-seguinte" aria-label="Próximo mês">›</button>
    </div>
    <div class="numeros">
      <div><small>Entrou</small><strong class="entrada" id="mes-entrou">…</strong></div>
      <div><small>Saiu</small><strong id="mes-saiu">…</strong></div>
      <div><small>Resultado</small><strong id="mes-resultado">…</strong></div>
      <div><small>Saldo no fim do mês</small><strong id="mes-saldo">…</strong></div>
    </div>
    <p class="previsao" id="mes-previsao" hidden>${AVISO_PREVISAO}</p>`;
  area.querySelector('#mes-anterior').addEventListener('click', () => trocarMes(-1));
  area.querySelector('#mes-seguinte').addEventListener('click', () => trocarMes(1));
  tela.querySelector('#inicio-grafico').innerHTML = '<h2>Saiu por categoria</h2><div class="grafico-area"></div>';
}

function trocarMes(passo) {
  mesResumo = mesVizinho(mesResumo, passo);
  carregarMes();
}

async function carregarMes() {
  const pedido = ++pedidoMes;
  const area = tela.querySelector('#inicio-mes');
  area.querySelector('#mes-nome').textContent = nomeDoMes(mesResumo);
  for (const id of ['mes-entrou', 'mes-saiu', 'mes-resultado', 'mes-saldo']) area.querySelector(`#${id}`).textContent = '…';
  area.querySelector('.login-erro')?.remove();
  area.querySelector('.botao-secundario')?.remove();

  const mes = `${mesResumo}-01`;
  const [resumo, categorias, orcamentos] = await Promise.all([
    banco.rpc('resumo_do_mes', { mes }),
    banco.rpc('saiu_por_categoria', { mes }),
    banco.from('orcamentos').select('*'),
  ]);
  if (pedido !== pedidoMes || !area.isConnected) return; // já trocou de mês (ou de tela)

  const error = resumo.error || categorias.error;
  if (error) {
    for (const id of ['mes-entrou', 'mes-saiu', 'mes-resultado', 'mes-saldo']) area.querySelector(`#${id}`).textContent = '—';
    const botao = elemento('button', 'botao-secundario', 'Tentar de novo');
    botao.type = 'button';
    botao.addEventListener('click', carregarMes);
    area.append(elemento('p', 'login-erro', mensagemErro(error, FALHA)), botao);
    desenharGrafico([]);
    return;
  }
  // A função devolve uma tabela de uma linha só: [ { entrou, saiu, saldo_fim } ].
  const { entrou, saiu, saldo_fim: saldoFim } = resumo.data[0];
  animarNumero(area.querySelector('#mes-entrou'), entrou, comSinal);
  animarNumero(area.querySelector('#mes-saiu'), -saiu, comSinal);
  animarNumero(area.querySelector('#mes-resultado'), entrou - saiu, comSinal);
  animarNumero(area.querySelector('#mes-saldo'), saldoFim, saldoTexto);
  area.querySelector('#mes-previsao').hidden = !temPrevisao(ultimoDiaDoMes(mesResumo), agora().data);
  // O orçamento tem erro próprio: se falhar, o resto do Início segue normal.
  const areaOrcamento = tela.querySelector('#inicio-orcamento');
  if (orcamentos.error) {
    areaOrcamento.textContent = '';
    areaOrcamento.append(elemento('h2', '', 'Orçamento'), elemento('p', 'login-erro', mensagemErro(orcamentos.error, FALHA)));
  } else {
    frasesDoOrcamento = avisosDoOrcamento(linhasDoOrcamento(limitesDoMes(orcamentos.data, mesResumo), categorias.data).linhas);
    atualizarFrases();
    desenharOrcamento(areaOrcamento, {
      mes: mesResumo, rotulo: nomeDoMes(mesResumo), linhas: orcamentos.data, gastos: categorias.data, aoMudar: carregarMes,
    });
  }
  // O Chart.js mede os nomes das categorias ao desenhar: espera a fonte Inter chegar.
  await document.fonts.ready;
  if (pedido === pedidoMes && area.isConnected) desenharGrafico(juntarOutras(categorias.data));
}

function desenharGrafico(lista) {
  const area = tela.querySelector('#inicio-grafico .grafico-area');
  grafico?.destroy(); // o gráfico anterior solta o <canvas> antes de sair
  grafico = null;
  area.textContent = '';
  if (!lista.length) {
    area.append(elemento('p', 'vazio-mini', 'Nada saiu neste mês.'));
    return;
  }
  // Sem o Chart.js (a internet caiu na primeira abertura): mostra os valores como lista.
  if (!window.Chart) {
    for (const x of lista) {
      const linha = elemento('p', 'linha-categoria');
      linha.append(elemento('span', '', x.categoria), elemento('strong', '', formatarReais(x.total)));
      area.append(linha);
    }
    return;
  }
  // O Chart.js precisa de uma caixa com altura definida em volta do <canvas>.
  const caixa = elemento('div', 'grafico');
  caixa.style.height = `${lista.length * 32 + 48}px`; // cada barra ganha seu espaço
  const canvas = elemento('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Saídas por categoria: ${lista.map((x) => `${x.categoria} ${formatarReais(x.total)}`).join(', ')}`);
  caixa.append(canvas);
  area.append(caixa);
  const cor = (variavel) => getComputedStyle(document.documentElement).getPropertyValue(variavel).trim(); // as cores do gráfico seguem o tema
  const reaisCurtos = (v) => formatarReais(v).replace(/,00$/, '');
  grafico = new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels: lista.map((x) => x.categoria),
      datasets: [{ data: lista.map((x) => x.total), backgroundColor: cor('--texto'), borderRadius: 4, barThickness: 14 }],
    },
    options: {
      indexAxis: 'y', // barras deitadas: o nome da categoria cabe à esquerda
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => formatarReais(c.raw) } } },
      scales: {
        x: { beginAtZero: true, grid: { color: cor('--linha') }, ticks: { color: cor('--apagado'), callback: reaisCurtos, maxRotation: 0, maxTicksLimit: 4 } },
        y: { grid: { display: false }, ticks: { color: cor('--texto'), font: { family: 'Inter' } } },
      },
    },
  });
}
