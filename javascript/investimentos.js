// investimentos.js — a tela de Investimentos (etapa 7): os ativos acompanhados e os preços do robô.
//
// Por quê assim: o app NÃO busca preço em nenhum site. Quem busca é o robô de cotações
// (python/cotacoes/, rodado pelo GitHub Actions), que grava no Supabase. Aqui só lemos:
//   ativos_com_preco → cada ativo com o último preço (e o valor em reais, para ação dos EUA)
//   indicadores      → o CDI e o dólar mais recentes
//   titulos_tesouro  → a lista de títulos para escolher
//   robo_execucoes   → quando o robô rodou (para avisar se ele parou)
// O app grava o ativo (tipo, código, nome e, no CDB, a % do CDI). Etapa 8: a carteira (rpc carteira())
// e os movimentos de compra e venda, abertos no detalhe do ativo (javascript/carteira.js).
//
// Regra de segurança: textos do banco entram com textContent, nunca innerHTML.

import { banco } from './supabase.js';
import { deDataHora, agora } from './datas.js';
import { formatarReais } from './dinheiro.js';
import { abrirDetalhe } from './carteira.js';
import { resumoDaCarteira, formatarPercentual, liquidoDaCaixinha } from './carteira-regras.js';
import {
  TIPOS, validarAtivo, situacaoDoPreco, roboParado, agruparPorTipo, formatarPreco, cdiAoAno, problemaDoRobo, direcaoDoPreco, ativosDaFaixa, minigrafico,
} from './investimentos-regras.js';
import {
  elemento, mensagemErro, mostrarErroGeral, mostrarErrosDosCampos, limparErros, enquantoEspera, enquantoSalva, ligarFechamento,
} from './formulario.js';
import { carregadorEmOndas } from './esqueleto.js';
import { ligarSegurar } from './segurar.js';

const FALHA = 'Não foi possível carregar. Tente de novo.';
// Fontes com hora (várias vezes por dia) e fontes diárias (só a data importa).
const DIARIOS = ['tesouro', 'fundo'];

let tela, areaLista, dialogo;
let emEdicao = null;   // o ativo aberto para editar, ou null em "Acompanhar ativo"
let titulos = [];      // lista do Tesouro (do robô)
let cdi = null;        // { valor, data } mais recente
// Etapa 8: guardados a cada carga, para o detalhe do ativo ler sem ir ao banco de novo.
let ativosPorId = {}, carteiraPorAtivo = {}, movimentosPorAtivo = {}, correntes = [], dolarAtual = null;
let historicoPorAtivo = {}; // id do ativo → [{ dia, preco }] (minigráfico; vazio se faltar)

export async function desenharInvestimentos(alvo) {
  tela = alvo;
  tela.innerHTML = `
    <div class="topo-area">
      <h1 class="titulo-grande">Investimentos</h1>
      <button type="button" class="botao-principal botao-novo">+ Ativo</button>
    </div>
    <div class="lista-ativos" aria-live="polite"></div>`;
  areaLista = tela.querySelector('.lista-ativos');
  tela.querySelector('.botao-novo').addEventListener('click', () => abrirFormulario(null));
  await carregar();
}

// --- Lista ---

const ultimoDo = (nome) => banco.from('indicadores').select('valor,data').eq('nome', nome)
  .order('data', { ascending: false }).limit(1);

async function carregar() {
  areaLista.replaceChildren(carregadorEmOndas('Atualizando cotações…'));
  const [ativos, respCdi, respDolar, respTitulos, execucoes, respCarteira, respMovs, respContas, respHistorico] = await Promise.all([
    banco.from('ativos_com_preco').select('*'),
    ultimoDo('CDI'),
    ultimoDo('USD'),
    banco.from('titulos_tesouro').select('nome').order('nome'),
    banco.from('robo_execucoes').select('*'),
    banco.rpc('carteira'),
    banco.from('movimentos').select('*').order('data_hora').order('criado_em'),
    banco.from('contas').select('id,descricao').eq('tipo', 'corrente').order('criado_em'),
    banco.from('precos_historico').select('ativo_id,dia,preco'),
  ]);
  if (!areaLista.isConnected) return; // saiu da tela enquanto carregava
  const respostas = [ativos, respCdi, respDolar, respTitulos, execucoes, respCarteira, respMovs, respContas];
  const error = respostas.find((r) => r.error)?.error;
  if (error) {
    areaLista.textContent = '';
    const botao = elemento('button', 'botao-secundario', 'Tentar de novo');
    botao.type = 'button';
    botao.addEventListener('click', carregar);
    areaLista.append(elemento('p', 'login-erro', mensagemErro(error, FALHA)), botao);
    return;
  }
  cdi = respCdi.data[0] ?? null;
  titulos = respTitulos.data.map((t) => t.nome);
  dolarAtual = respDolar.data[0] ?? null;
  correntes = respContas.data;
  // Object.fromEntries([[chave, valor], ...]) = monta um dicionário (como dict(lista) no Python)
  ativosPorId = Object.fromEntries(ativos.data.map((a) => [a.id, a]));
  movimentosPorAtivo = {};
  for (const m of respMovs.data) (movimentosPorAtivo[m.ativo_id] ??= []).push(m);
  // Caixinha: o valor da carteira passa a ser o LÍQUIDO estimado (descontados IR e IOF), como o banco mostra.
  const linhasCarteira = respCarteira.data.map((l) => (ativosPorId[l.ativo_id]?.tipo === 'cdb' && !l.sem_preco ? comLiquido(l) : l));
  carteiraPorAtivo = Object.fromEntries(linhasCarteira.map((l) => [l.ativo_id, l]));
  // O histórico é um extra: se a tabela ainda não existe (sql/17) ou a busca falha, só não há minigráfico.
  historicoPorAtivo = {};
  for (const h of respHistorico.error ? [] : respHistorico.data) (historicoPorAtivo[h.ativo_id] ??= []).push(h);
  desenharLista(ativos.data, dolarAtual, execucoes.data, linhasCarteira);
}

// Uma linha da carteira da caixinha com o valor líquido (liquidoDaCaixinha, em carteira-regras.js). Guarda o bruto e o imposto.
function comLiquido(l) {
  const aplicacoes = (movimentosPorAtivo[l.ativo_id] ?? []).filter((m) => m.tipo === 'compra')
    .map((m) => ({ valor: Number(m.valor), data: deDataHora(m.data_hora).data }));
  const investido = Number(l.investido);
  const { liquido, imposto } = liquidoDaCaixinha({ investido, valorAtual: Number(l.valor_atual), aplicacoes, hoje: agora().data });
  return { ...l, valor_bruto: l.valor_atual, imposto, valor_atual: liquido, rendimento: investido > 0 ? liquido / investido - 1 : l.rendimento };
}

// O que o detalhe do ativo precisa (lido do que já foi carregado).
function dadosDoAtivo(id) {
  const ativo = ativosPorId[id];
  if (!ativo) return null;
  return { ativo, linha: carteiraPorAtivo[id] ?? null, movimentos: movimentosPorAtivo[id] ?? [], correntes, dolar: dolarAtual };
}

const diaMes = (data) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

function desenharLista(ativos, dolar, execucoes, linhasCarteira) {
  areaLista.textContent = '';
  const agora = new Date().toISOString();

  // Resumo da carteira (só quando já há compras): valor hoje, investido e rendimento.
  if (linhasCarteira.length) {
    const r = resumoDaCarteira(linhasCarteira);
    const resumo = elemento('div', 'resumo-carteira');
    resumo.append(elemento('small', '', 'Carteira hoje'), elemento('div', 'total', formatarReais(r.valorAtual)));
    const linha = elemento('div', 'linha');
    linha.append(elemento('span', '', `Investido ${formatarReais(r.investido)}`),
      elemento('span', r.rendimento > 0 ? 'pos' : r.rendimento < 0 ? 'neg' : '', formatarPercentual(r.rendimento)));
    resumo.append(linha);
    if (r.semPreco) {
      resumo.append(elemento('small', '', `${r.semPreco} ativo${r.semPreco > 1 ? 's' : ''} sem preço fora do total`));
    }
    areaLista.append(resumo);
  }

  // Aviso do robô: nunca rodou, ou parou há mais de um dia.
  const parado = roboParado(execucoes, agora);
  if (!execucoes.length) {
    areaLista.append(elemento('p', 'alerta', 'O robô ainda não rodou. Os preços aparecem depois da primeira execução.'));
  } else if (parado) {
    areaLista.append(elemento('p', 'alerta',
      `O robô não roda desde ${parado}. Os preços podem estar velhos. Veja em GitHub → Actions → Cotações.`));
  }
  // Rodou, mas uma fonte falhou (ex.: token vencido, CDI fora do ar): mostra o motivo.
  const problema = problemaDoRobo(execucoes);
  if (problema) areaLista.append(elemento('p', 'alerta', `O robô teve um problema na última execução: ${problema}`));

  // Faixa do CDI (ao ano) e do dólar.
  if (cdi || dolar) {
    const faixa = elemento('div', 'indicadores');
    if (cdi) faixa.append(texto('CDI ', `${cdiAoAno(cdi.valor, 100).toFixed(2).replace('.', ',')}% a.a.`));
    if (dolar) faixa.append(texto('Dólar ', formatarPreco(dolar.valor, 'BRL')));
    faixa.append(elemento('small', '', diaMes((dolar ?? cdi).data)));
    areaLista.append(faixa);
  }

  if (!ativos.length) {
    const vazio = elemento('div', 'vazio');
    vazio.append(elemento('strong', '', 'Acompanhe seu primeiro ativo'),
      elemento('p', '', 'Cadastre ações, FIIs, cripto, Tesouro, fundos ou um CDB. O robô busca o preço sozinho algumas vezes por dia.'));
    areaLista.append(vazio);
    return;
  }
  // A faixa fica no topo, mas só é preenchida depois da lista: as setas dependem do que o "piscar" já comparou.
  const faixaCotacoes = elemento('div', 'faixa-cotacoes');
  faixaCotacoes.setAttribute('aria-hidden', 'true'); // repete a lista logo abaixo: leitor de tela pula
  faixaCotacoes.hidden = true;
  areaLista.append(faixaCotacoes);
  for (const grupo of agruparPorTipo(ativos)) {
    const bloco = elemento('section', 'grupo-ativos');
    bloco.append(elemento('h2', 'grupo', grupo.nome));
    for (const a of grupo.ativos) bloco.append(itemDoAtivo(a, agora));
    areaLista.append(bloco);
  }
  preencherFaixa(faixaCotacoes, ativosDaFaixa(ativos));
}

// Faixa que rola: código e preço de cada ativo, com ▲ ou ▼ se o preço mudou desde a última visita
// (a mesma comparação do piscar). O conteúdo é repetido duas vezes: ao fim da primeira volta a segunda
// ocupa o lugar dela e o CSS recomeça sem pulo.
function preencherFaixa(faixa, itens) {
  if (!itens.length) return;
  const trilho = elemento('div', 'rolagem'); // não 'trilho': essa classe é do deslizar-para-pagar e tem borda/altura próprias
  for (let volta = 0; volta < 2; volta++) {
    for (const a of itens) {
      const span = elemento('span', 'cotacao');
      span.append(elemento('b', '', a.codigo), formatarPreco(a.preco_brl, 'BRL', a.tipo));
      const direcao = piscas.get(a.id)?.direcao;
      if (direcao) span.append(elemento('i', direcao === 'subiu' ? 'sobe' : 'cai', direcao === 'subiu' ? '▲' : '▼'));
      if (direcao === 'caiu') span.classList.add('negativa'); // preço que caiu fica todo em vermelho
      trilho.append(span);
    }
  }
  faixa.replaceChildren(trilho);
  faixa.hidden = false;
}

// "CDI <strong>14,65% a.a.</strong>"
function texto(rotulo, valor) {
  const span = elemento('span', '', rotulo);
  span.append(elemento('strong', '', valor));
  return span;
}

// --- Piscar quando o preço muda ---
// O último preço visto de cada ativo fica guardado neste aparelho (localStorage). Ao abrir a tela, se o robô
// atualizou o preço desde a última visita, o valor pisca em verde (subiu) ou vermelho (caiu) por ~2 segundos.
// Se a tela for redesenhada logo em seguida, o piscar continua (por 4 segundos) em vez de se perder.
const precoVisto = (id) => { try { return localStorage.getItem(`precoVisto:${id}`); } catch { return null; } };
const guardarPrecoVisto = (id, v) => { try { localStorage.setItem(`precoVisto:${id}`, String(v)); } catch { /* sem armazenamento: só não pisca */ } };
const piscas = new Map(); // id do ativo → { direcao, ate (milissegundos) }

function piscarSePrecoMudou(el, ativo) {
  const agoraMs = Date.now();
  let pisca = piscas.get(ativo.id);
  if (!pisca || pisca.ate < agoraMs) {
    const direcao = direcaoDoPreco(precoVisto(ativo.id), ativo.preco_brl);
    guardarPrecoVisto(ativo.id, ativo.preco_brl);
    pisca = { direcao, ate: agoraMs + 4000 };
    piscas.set(ativo.id, pisca);
  }
  if (pisca.direcao) el.classList.add(pisca.direcao === 'subiu' ? 'pisca-sobe' : 'pisca-cai');
}

function itemDoAtivo(a, agora) {
  const item = elemento('button', 'ativo');
  item.type = 'button';
  const esq = elemento('span', 'esq');
  esq.append(elemento('span', 'codigo', a.codigo));
  const dir = elemento('span', 'dir');

  if (a.tipo === 'cdb') {
    // CDB estilo caixinha: a taxa ao ano sai do CDI mais recente do robô.
    const taxa = Number(a.taxa_cdi);
    esq.append(elemento('span', 'nome', `${String(taxa).replace('.', ',')}% do CDI`));
    if (cdi) {
      dir.append(elemento('span', 'preco', `${cdiAoAno(cdi.valor, taxa).toFixed(2).replace('.', ',')}% a.a.`),
        elemento('span', 'quando', `pelo CDI de ${diaMes(cdi.data)}`));
    } else {
      dir.append(elemento('span', 'preco', '—'), elemento('span', 'quando', 'Aguardando o CDI do robô'));
    }
  } else {
    // Ação dos EUA: o nome mostra também o preço em dólar.
    const detalhe = [a.nome, a.moeda === 'USD' && a.preco ? formatarPreco(a.preco, 'USD') : null].filter(Boolean).join(' · ');
    if (detalhe) esq.append(elemento('span', 'nome', detalhe));
    const situacao = situacaoDoPreco(a, agora);
    if (a.erro) {
      dir.append(elemento('span', 'erro', a.erro));
    } else if (situacao === 'sem-preco') {
      dir.append(elemento('span', 'preco', '—'), elemento('span', 'quando', 'Aguardando o robô'));
    } else {
      const { data, hora } = deDataHora(a.cotado_em);
      const quando = DIARIOS.includes(a.tipo) ? `de ${diaMes(data)}` : `às ${hora} de ${diaMes(data)}`;
      dir.append(elemento('span', 'preco', formatarPreco(a.preco_brl, 'BRL', a.tipo)), elemento('span', 'selo', 'COTAÇÃO'),
        situacao === 'desatualizado'
          ? elemento('span', 'quando velho', `desatualizado · ${diaMes(data)}`)
          : elemento('span', 'quando', quando));
    }
  }
  // Etapa 8: com compras, o lado direito mostra o valor de hoje e o rendimento da carteira.
  const linha = carteiraPorAtivo[a.id];
  if (linha) {
    const cotas = String(Number(linha.cotas)).replace('.', ',');
    if (a.tipo !== 'cdb') {
      esq.append(elemento('span', 'num', `${cotas} cotas · médio ${formatarPreco(linha.preco_medio, a.moeda ?? 'BRL', a.tipo)}`));
    }
    esq.append(elemento('span', 'num', `investido ${formatarReais(linha.investido)}`));
    dir.textContent = '';
    if (linha.sem_preco) {
      dir.append(elemento('span', 'preco', '—'),
        elemento('span', 'quando', a.tipo === 'cdb' ? 'Aguardando o CDI do robô' : `sem preço · fora do total${a.erro ? ` · ${a.erro}` : ''}`)); // mostra o motivo do robô
    } else {
      const rend = linha.rendimento === null ? null : Number(linha.rendimento);
      const valz = linha.valorizacao === null ? null : Number(linha.valorizacao);
      // Ação dos EUA: a valorização (em US$) e o rendimento (em R$, com o dólar) são diferentes.
      const textoPct = a.moeda === 'USD' && valz !== null
        ? `${formatarPercentual(valz)} · rende ${formatarPercentual(rend)}` : formatarPercentual(rend);
      dir.append(elemento('span', 'preco', formatarReais(linha.valor_atual)),
        elemento('span', 'selo', a.tipo === 'cdb' ? 'LÍQUIDO' : 'COTAÇÃO'),
        elemento('span', `num${rend > 0 ? ' pos' : rend < 0 ? ' neg' : ''}`, textoPct));
    }
  }
  const precoNaTela = dir.querySelector('.preco');
  if (precoNaTela && a.tipo !== 'cdb' && !a.erro && a.preco_brl !== null && a.preco_brl !== undefined) piscarSePrecoMudou(precoNaTela, a);
  item.append(esq);
  const grafico = a.erro ? null : minigrafico(historicoPorAtivo[a.id] ?? [], 80, 24, linha && !linha.sem_preco ? linha.rendimento : null);
  if (grafico) item.append(desenharMinigrafico(grafico, a.codigo));
  item.append(dir);
  item.addEventListener('click', () => abrirDetalhe(a.id, dadosDoAtivo, carregar, abrirFormulario));
  return item;
}

// A linha dos últimos ~30 dias: verde se o preço terminou acima do começo, vermelho se abaixo.
function desenharMinigrafico({ pontos, direcao }, codigo) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 80 24');
  svg.setAttribute('class', `minigrafico ${direcao}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${codigo} nos últimos dias: ${direcao === 'subiu' ? 'subiu' : direcao === 'caiu' ? 'caiu' : 'estável'}`);
  const linha = document.createElementNS(NS, 'polyline');
  linha.setAttribute('points', pontos);
  svg.append(linha);
  return svg;
}

// --- Acompanhar / editar ativo ---

function abrirFormulario(ativo) {
  if (!dialogo) criarDialogo();
  emEdicao = ativo;
  const form = dialogo.querySelector('form');
  form.reset();
  limparErros(dialogo);
  dialogo.querySelector('h3').textContent = ativo ? 'Editar ativo' : 'Acompanhar ativo';
  dialogo.querySelector('.excluir').hidden = !ativo;
  form.titulo_tesouro.replaceChildren(new Option('Escolha', ''), ...titulos.map((t) => new Option(t)));
  if (ativo) {
    form.codigo.value = ativo.codigo;
    form.nome.value = ativo.nome ?? '';
    form.taxa_cdi.value = ativo.taxa_cdi ? String(Number(ativo.taxa_cdi)).replace('.', ',') : '';
  }
  escolherTipo(ativo ? ativo.tipo : 'acao');
  dialogo.showModal();
}

// Mostra só os campos do tipo escolhido. Na edição, tipo e código ficam travados (o banco também trava).
function escolherTipo(tipo) {
  const form = dialogo.querySelector('form');
  form.tipo.value = tipo;
  const editando = Boolean(emEdicao);
  for (const botao of dialogo.querySelectorAll('[data-tipo]')) {
    botao.setAttribute('aria-pressed', String(botao.dataset.tipo === tipo));
    botao.disabled = editando;
  }
  const info = TIPOS.find((t) => t.id === tipo);
  const tesouro = tipo === 'tesouro' && !editando;
  dialogo.querySelector('.campo-codigo').hidden = tesouro;
  dialogo.querySelector('.campo-titulo').hidden = !tesouro;
  dialogo.querySelector('.aviso-titulos').hidden = !(tesouro && !titulos.length);
  dialogo.querySelector('.campo-taxa').hidden = tipo !== 'cdb';
  dialogo.querySelector('.campo-nome').hidden = tipo === 'cdb'; // no CDB, o "código" já é o nome
  form.codigo.readOnly = editando;
  dialogo.querySelector('label[for="campo-codigo-ativo"]').textContent =
    tipo === 'cdb' ? 'Nome' : tipo === 'fundo' ? 'CNPJ' : 'Código';
  dialogo.querySelector('.ajuda-codigo').textContent = info.exemplo;
}

function criarDialogo() {
  dialogo = document.createElement('dialog');
  dialogo.className = 'folha';
  dialogo.setAttribute('aria-labelledby', 'titulo-form-ativo');
  // HTML fixo (nada vindo do banco), por isso pode usar innerHTML.
  dialogo.innerHTML = `
    <form novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-form-ativo">Acompanhar ativo</h3>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <input type="hidden" name="tipo">
      <p class="rotulo-campo">Tipo</p>
      <div class="tipos" role="group" aria-label="Tipo">
        ${TIPOS.map((t) => `<button type="button" data-tipo="${t.id}">${t.curto}</button>`).join('')}
      </div>
      <div class="campo campo-codigo"><label for="campo-codigo-ativo">Código</label>
        <input id="campo-codigo-ativo" name="codigo" placeholder=" " maxlength="60" autocomplete="off" autocapitalize="characters">
        <p class="ajuda ajuda-codigo"></p></div>
      <div class="campo campo-titulo"><label for="campo-titulo-ativo">Título</label>
        <select id="campo-titulo-ativo" name="titulo_tesouro"></select>
        <p class="ajuda aviso-titulos">A lista do Tesouro aparece depois da primeira execução noturna do robô.</p></div>
      <div class="campo campo-taxa"><label for="campo-taxa-ativo">% do CDI</label>
        <input id="campo-taxa-ativo" name="taxa_cdi" inputmode="decimal" placeholder="100">
        <p class="ajuda">Quanto rende do CDI: 100 = 100% do CDI.</p></div>
      <div class="campo campo-nome"><label for="campo-nome-ativo">Nome (opcional)</label>
        <input id="campo-nome-ativo" name="nome" placeholder=" " maxlength="40" autocomplete="off"></div>
      <div class="acoes">
        <button type="button" class="botao-secundario cancelar">Cancelar</button>
        <button type="submit" class="botao-principal salvar">Salvar</button>
      </div>
      <button type="button" class="excluir">Excluir</button>
      <p class="dica-segurar">Segure por 1 segundo para parar de acompanhar este ativo. Só dá para excluir um ativo sem compras ou vendas.</p>
    </form>`;
  document.body.append(dialogo);
  for (const botao of dialogo.querySelectorAll('[data-tipo]')) {
    botao.addEventListener('click', () => escolherTipo(botao.dataset.tipo));
  }
  ligarFechamento(dialogo);
  dialogo.querySelector('form').addEventListener('submit', salvar);
  // Excluir é sem volta: só acontece se o botão for SEGURADO por ~1 segundo (segurar.js).
  ligarSegurar(dialogo.querySelector('.excluir'), excluir, {
    rotulo: 'Segure para excluir', mensagem: () => `Parar de acompanhar "${emEdicao.codigo}"?`,
  });
}

async function salvar(evento) {
  evento.preventDefault();
  const botao = dialogo.querySelector('.salvar');
  if (botao.disabled) return; // toque duplo
  limparErros(dialogo);
  const form = dialogo.querySelector('form');
  const tipo = form.tipo.value;
  const { erros, registro } = validarAtivo({
    tipo,
    codigo: tipo === 'tesouro' && !emEdicao ? form.titulo_tesouro.value : form.codigo.value,
    nome: form.nome.value,
    taxa_cdi: form.taxa_cdi.value,
  });
  // O erro do código do Tesouro aparece embaixo da lista de títulos.
  if (erros.codigo && tipo === 'tesouro' && !emEdicao) { erros.titulo_tesouro = 'Escolha o título.'; delete erros.codigo; }
  if (!registro) return mostrarErrosDosCampos(dialogo, erros);

  botao.textContent = 'Salvando…';
  const { error } = await enquantoSalva(dialogo, () => {
    if (!emEdicao) return banco.from('ativos').insert(registro);
    // Na edição só vão as colunas que o app pode mudar (o banco recusa as outras).
    const mudancas = registro.tipo === 'cdb' ? { taxa_cdi: registro.taxa_cdi } : { nome: registro.nome };
    return banco.from('ativos').update(mudancas).eq('id', emEdicao.id);
  });
  botao.textContent = 'Salvar';
  // 23505 = já existe um ativo igual (mesmo tipo e código)
  if (error?.code === '23505') return mostrarErroGeral(dialogo, 'Você já acompanha este ativo.');
  if (error) return mostrarErroGeral(dialogo, mensagemErro(error, 'Não foi possível salvar. Tente de novo.'));
  dialogo.close();
  await carregar();
}

async function excluir() {
  const { error } = await enquantoEspera(dialogo, () => banco.from('ativos').delete().eq('id', emEdicao.id));
  // 23503 = o banco recusou porque há compras ou vendas apontando para o ativo
  if (error?.code === '23503') return mostrarErroGeral(dialogo, 'Este ativo tem compras ou vendas. Exclua-as antes.');
  if (error) return mostrarErroGeral(dialogo, mensagemErro(error, 'Não foi possível excluir. Tente de novo.'));
  dialogo.close();
  await carregar();
}
