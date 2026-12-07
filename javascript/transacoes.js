// transacoes.js — a tela "Transações": filtros, histórico por dia, lançar, editar e excluir.
//
// Por quê assim: a lista é sempre uma consulta ao banco com os filtros escolhidos (mês ou dia,
// conta, categoria, tipo). Os limites de data são montados no fuso de São Paulo (datas.js),
// para uma compra às 23:30 do dia 30 não cair no dia seguinte.
// O formulário reaproveita as peças de formulario.js, as mesmas da tela de contas.
// Etapa 4: a lista lê da visão "lancamentos" (sql/03_faturas.sql), que abre cada compra parcelada
// em uma parcela por mês ("Notebook 2/7"). Tocar numa parcela abre a compra toda.
// Modo "Por fatura" (cartões): em vez do mês da DATA, o mês passa a ser o da FATURA, como o banco mostra
// (a parcela de 27/11 de um cartão que fecha dia 11 está na fatura de dezembro). Sem SQL: a visão
// "lancamentos" já traz a coluna "fatura"; o resumo vem da visão "faturas".
// Assinaturas "Futuras": no modo por data, as cobranças que ainda vão acontecer aparecem na lista (esmaecidas,
// fora dos totais), calculadas por assinaturas-regras.js, porque o banco só cria a cobrança no dia dela.
// A janela para mudar/desativar assinaturas abre ao tocar numa cobrança futura da lista.

import { banco } from './supabase.js';
import { formatarReais } from './dinheiro.js';
import { validarTransacao, CATEGORIAS_PADRAO, qualVazio } from './transacoes-regras.js';
import { intervaloDoMes, intervaloDoDia, deDataHora, agora, FUSO_FIXO } from './datas.js';
import { cobrarAssinaturas, abrirAssinaturas } from './assinaturas.js';
import { cobrancasDoMes } from './assinaturas-regras.js';
import { ligarSegurar } from './segurar.js';
import { avisarExclusao } from './desfazer.js';
import { abrirFatura, NOMES_SITUACAO } from './faturas.js';
import { situacoesDasFaturas, mesDaFaturaAtual } from './faturas-regras.js';
import {
  elemento, campo, centavosParaCampo, mensagemErro, mostrarErroGeral,
  mostrarErrosDosCampos, limparErros, enquantoEspera, enquantoSalva, ligarFechamento, seloDaConta,
} from './formulario.js';
import { ligarDeslizante } from './deslizante.js';
import { esqueleto } from './esqueleto.js';
import { siglaDaCategoria, carregarIcones, categoriasCriadas } from './categorias.js';

// Filtro escolhido: vale enquanto o app está aberto (volta ao mês atual ao reabrir).
// fatura: '' = lista por data (padrão); com o id de um cartão = modo "Por fatura" daquele cartão.
const filtro = { mes: agora().mes, dia: '', conta_id: '', categoria: '', tipo: '', fatura: '' };
let contas = [];        // contas e cartões cadastrados (para o filtro, o formulário e os selos)
let categorias = [];    // padrão + as que já foram usadas
let ultimaConta = '';   // a última conta usada no formulário, para já vir escolhida
let areaLista, dialogo, emEdicao;
let excluindoId = null; // compra com exclusão adiada (aviso "Desfazer" na tela): some da lista até concluir ou desfazer
let ultimoPedido = 0;  // número da busca mais recente (respostas atrasadas de buscas antigas são ignoradas)

// Ponto de entrada: o app.js chama isto quando a tela é "transacoes".
export async function desenharTransacoes(tela) {
  if (!filtro.dia && !filtro.conta_id && !filtro.categoria && !filtro.tipo && !filtro.fatura) filtro.mes = agora().mes;
  tela.innerHTML = `
    <div class="topo-area">
      <h1 class="titulo-grande">Transações</h1>
      <div class="nova-expansivel">
        <div class="nova-opcoes" id="nova-opcoes">
          <button type="button" class="botao-secundario" data-novo="saida">Saída</button>
          <button type="button" class="botao-secundario" data-novo="entrada">Entrada</button>
        </div>
        <button type="button" class="botao-principal botao-novo" aria-expanded="false" aria-controls="nova-opcoes">+ Nova</button>
      </div>
    </div>
    <div class="filtros"></div>
    <div class="lista-transacoes" aria-live="polite"></div>`;
  areaLista = tela.querySelector('.lista-transacoes');
  areaLista.replaceChildren(esqueleto(5));
  const botaoNova = tela.querySelector('.botao-novo');
  // "+ Nova" abre Saída e Entrada; tocar numa abre o formulário já nesse tipo.
  const expansivel = tela.querySelector('.nova-expansivel');
  const alternar = (aberto) => { expansivel.classList.toggle('aberto', aberto); botaoNova.setAttribute('aria-expanded', String(aberto)); };
  botaoNova.addEventListener('click', () => alternar(!expansivel.classList.contains('aberto')));
  for (const opcao of expansivel.querySelectorAll('[data-novo]')) {
    opcao.addEventListener('click', () => { alternar(false); abrirFormulario(null, 1, opcao.dataset.novo); });
  }
  expansivel.addEventListener('keydown', (e) => { if (e.key === 'Escape') alternar(false); });
  document.addEventListener('click', (e) => { if (expansivel.isConnected && !expansivel.contains(e.target)) alternar(false); });

  // Promise.all = faz as buscas ao mesmo tempo e espera todas. As assinaturas são cobradas
  // junto, para as cobranças de hoje já aparecerem na lista.
  const [respContas, respCategorias] = await Promise.all([
    banco.from('contas').select('id, descricao, banco, tipo').order('criado_em'),
    banco.from('categorias_usadas').select('categoria'),
    carregarIcones(), // traz também as categorias criadas na aba Categorias do Perfil
    cobrarAssinaturas(),
  ]);
  const erro = respContas.error || respCategorias.error;
  if (erro) return mostrarFalhaNaLista(erro, () => desenharTransacoes(tela));

  contas = respContas.data;
  // O cartão do modo "Por fatura" pode ter sido excluído (ou deixado de ser cartão): volta para "Por data".
  if (filtro.fatura && !contas.some((c) => c.id === filtro.fatura && c.tipo === 'credito')) filtro.fatura = '';
  categorias = [];
  juntarCategorias([...CATEGORIAS_PADRAO, ...respCategorias.data.map((t) => t.categoria), ...categoriasCriadas()]);

  if (contas.length === 0) {
    botaoNova.hidden = true;
    areaLista.textContent = '';
    areaLista.append(estadoVazio('Cadastre uma conta primeiro',
      'Toda transação sai de uma conta ou de um cartão.',
      'Ir para Contas e cartões', () => { location.hash = '#contas'; }));
    return;
  }
  desenharFiltros(tela.querySelector('.filtros'));
  await carregar();
}

// Junta categorias sem repetir, ignorando maiúsculas: "mercado" não entra se "Mercado" já está.
function juntarCategorias(novas) {
  for (const cat of novas) {
    if (!categorias.some((c) => c.toLowerCase() === cat.toLowerCase())) categorias.push(cat);
  }
}

// --- Filtros ---

// A linha principal tem o mês, o botão "Filtros" e o botão "Futuras" (as assinaturas). Todos os outros
// filtros (modo, conta, categoria, tipo, dia) ficam num popup que abre pelo botão "Filtros".
let dialogoFiltros; // o popup atual (o anterior é removido a cada desenho da tela, para não duplicar)

function desenharFiltros(area) {
  // Valores do banco (descrição, categoria) entram como textContent/value, nunca como HTML.
  area.innerHTML = `
    <input type="month" class="filtro-mes" aria-label="Mês">
    <button type="button" class="chip leve botao-filtros" aria-haspopup="dialog">Filtros</button>`;

  dialogoFiltros?.remove();
  dialogoFiltros = document.createElement('dialog');
  dialogoFiltros.className = 'folha';
  dialogoFiltros.setAttribute('aria-labelledby', 'titulo-filtros');
  dialogoFiltros.innerHTML = `
    <form method="dialog" novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-filtros">Filtros</h3>
      <div class="campo campo-visao" hidden><label for="filtro-visao">Mostrar</label>
        <select id="filtro-visao" class="filtro-visao"><option value="">Por data</option></select></div>
      <div class="campo"><label for="filtro-conta">Conta ou cartão</label>
        <select id="filtro-conta" class="filtro-conta"><option value="">Todas as contas</option></select></div>
      <div class="campo"><label for="filtro-categoria">Categoria</label>
        <select id="filtro-categoria" class="filtro-categoria"><option value="">Todas as categorias</option></select></div>
      <div class="campo"><label for="filtro-tipo">Tipo</label>
        <select id="filtro-tipo" class="filtro-tipo">
          <option value="">Entradas e saídas</option><option value="saida">Só saídas</option><option value="entrada">Só entradas</option>
        </select></div>
      <div class="campo"><label for="filtro-dia">Dia</label>
        <input id="filtro-dia" type="date" class="filtro-dia"></div>
      <div class="acoes">
        <button type="button" class="botao-secundario limpar-filtros">Limpar filtros</button>
        <button type="button" class="botao-principal pronto">Pronto</button>
      </div>
    </form>`;
  document.body.append(dialogoFiltros);

  const popup = dialogoFiltros;
  for (const c of contas) popup.querySelector('.filtro-conta').append(new Option(c.descricao, c.id));
  // "Por data" (padrão) ou "Fatura · <cartão>": só aparece se houver cartão de crédito.
  const visao = popup.querySelector('.filtro-visao');
  const cartoes = contas.filter((c) => c.tipo === 'credito');
  popup.querySelector('.campo-visao').hidden = cartoes.length === 0;
  for (const c of cartoes) visao.append(new Option(`Fatura · ${c.descricao}`, c.id));
  for (const cat of categorias) popup.querySelector('.filtro-categoria').append(new Option(cat, cat));

  const campos = {
    mes: area.querySelector('.filtro-mes'), dia: popup.querySelector('.filtro-dia'),
    conta_id: popup.querySelector('.filtro-conta'), categoria: popup.querySelector('.filtro-categoria'),
    tipo: popup.querySelector('.filtro-tipo'),
  };
  const botao = area.querySelector('.botao-filtros');

  // Mostra os valores atuais do filtro e o número de filtros ligados no botão "Filtros".
  function atualizar() {
    for (const [nome, entrada] of Object.entries(campos)) entrada.value = filtro[nome];
    visao.value = filtro.fatura;
    // No modo "Por fatura" a conta já é o cartão e o dia não vale: os dois campos ficam desligados.
    campos.dia.disabled = campos.conta_id.disabled = Boolean(filtro.fatura);
    const escolhidos = ['fatura', 'dia', 'conta_id', 'categoria', 'tipo'].filter((n) => filtro[n]).length;
    botao.textContent = escolhidos ? `Filtros (${escolhidos})` : 'Filtros';
    botao.classList.toggle('leve', !escolhidos);
  }

  for (const [nome, entrada] of Object.entries(campos)) {
    entrada.addEventListener('change', () => {
      filtro[nome] = entrada.value;
      if (nome === 'dia' && entrada.value) filtro.mes = entrada.value.slice(0, 7); // dia manda no mês
      if (nome === 'mes') filtro.dia = '';                                          // trocou de mês: esquece o dia
      // mês apagado ou digitado num formato estranho (alguns navegadores mostram texto): volta ao atual
      if (nome === 'mes' && !/^\d{4}-\d{2}$/.test(entrada.value)) filtro.mes = agora().mes;
      atualizar();
      carregar();
    });
  }
  visao.addEventListener('change', async () => {
    const escolhido = visao.value;
    filtro.fatura = escolhido;
    filtro.dia = '';
    filtro.conta_id = '';
    if (escolhido) {
      // Abre na fatura "atual" do cartão (a aberta; senão a última fechada ou vencida).
      const { data, error } = await banco.from('faturas').select('*').eq('cartao_id', escolhido);
      if (filtro.fatura !== escolhido) return; // trocou de novo enquanto buscava: vale a última escolha
      filtro.mes = error ? agora().mes : mesDaFaturaAtual(data, agora().data, agora().mes);
    }
    atualizar();
    carregar();
  });
  // Os filtros valem na hora (a lista muda por trás do popup); "Pronto", tocar fora e Esc só fecham.
  botao.addEventListener('click', () => popup.showModal());
  popup.querySelector('.pronto').addEventListener('click', () => popup.close());
  popup.addEventListener('click', (evento) => { if (evento.target === popup) popup.close(); });
  popup.querySelector('.limpar-filtros').addEventListener('click', () => { limparFiltros(); atualizar(); carregar(); });
  atualizar();
}

function limparFiltros() {
  Object.assign(filtro, { mes: agora().mes, dia: '', conta_id: '', categoria: '', tipo: '', fatura: '' });
}

// --- Lista ---

async function carregar() {
  const pedido = ++ultimoPedido;
  areaLista.replaceChildren(esqueleto(5));
  if (filtro.fatura) return carregarPorFatura(pedido);
  const { inicio, fim } = filtro.dia ? intervaloDoDia(filtro.dia) : intervaloDoMes(filtro.mes);
  // gte = "maior ou igual", lt = "menor que": do início (incluso) até o fim (fora).
  // "lancamentos" = uma linha por parcela (compra à vista = uma linha só)
  let consulta = banco.from('lancamentos').select('*')
    .gte('data_hora', inicio).lt('data_hora', fim)
    .order('data_hora', { ascending: false });
  for (const nome of ['conta_id', 'categoria', 'tipo']) {
    if (filtro[nome]) consulta = consulta.eq(nome, filtro[nome]);
  }
  const [resp, respAss] = await Promise.all([consulta, banco.from('assinaturas').select('*').eq('ativa', true)]);
  if (pedido !== ultimoPedido) return; // chegou depois de uma busca mais nova: descarta
  const erro = resp.error || respAss.error;
  if (erro) return mostrarFalhaNaLista(erro, carregar);
  await desenharLista(resp.data.filter((t) => t.id !== excluindoId), futurasDoFiltro(respAss.data), pedido);
}

// As cobranças futuras do mês escolhido que passam pelos filtros (conta, categoria, tipo e dia).
function futurasDoFiltro(assinaturas) {
  if (filtro.tipo === 'entrada') return []; // assinatura é sempre saída
  return cobrancasDoMes(assinaturas, filtro.mes, new Date().toISOString())
    .filter((f) => (!filtro.conta_id || f.assinatura.conta_id === filtro.conta_id)
      && (!filtro.categoria || f.assinatura.categoria === filtro.categoria)
      && (!filtro.dia || deDataHora(f.data_hora).data === filtro.dia))
    .map((f) => ({ // no formato de uma linha de "lancamentos", marcada como futura
      id: f.assinatura.id, titulo: f.assinatura.titulo, valor: f.assinatura.valor, categoria: f.assinatura.categoria,
      conta_id: f.assinatura.conta_id, tipo: 'saida', data_hora: f.data_hora, assinatura_id: f.assinatura.id, futura: true,
    }));
}

async function desenharLista(reais, futuras, pedido) {
  // Reais e futuras juntas, da mais nova para a mais antiga.
  const transacoes = [...reais, ...futuras].sort((x, y) => new Date(y.data_hora) - new Date(x.data_hora));
  if (transacoes.length === 0) {
    // Lista vazia: contamos TODAS as transações para saber qual aviso faz sentido.
    const { count, error } = await banco.from('transacoes').select('id', { count: 'exact', head: true });
    if (pedido !== ultimoPedido) return;
    if (error) return mostrarFalhaNaLista(error, carregar);
    const temFiltro = Boolean(filtro.dia || filtro.conta_id || filtro.categoria || filtro.tipo || filtro.mes !== agora().mes);
    const caso = qualVazio({ total: count, temFiltro });
    areaLista.textContent = '';
    if (caso === 'primeiro-uso') {
      areaLista.append(estadoVazio('Nenhuma transação ainda', 'Toque em "+ Nova" para lançar a primeira.'));
    } else if (caso === 'filtro') {
      areaLista.append(estadoVazio('Nada encontrado neste filtro', 'Tente outro mês ou outros filtros.', 'Limpar filtros',
        () => { limparFiltros(); redesenharFiltros(); carregar(); }));
    } else {
      areaLista.append(estadoVazio(`Nada lançado em ${nomeDoMes(filtro.mes)}`, 'Toque em "+ Nova" para lançar.'));
    }
    return;
  }

  areaLista.textContent = '';
  desenharItens(transacoes);
}

// Os itens agrupados por dia ("Hoje", "Ontem", "Sex, 27 nov"). Serve aos dois modos da lista.
function desenharItens(transacoes) {
  const hoje = agora().data;
  const ontem = deDataHora(new Date(Date.now() - 86400000).toISOString()).data;
  const porId = Object.fromEntries(contas.map((c) => [c.id, c]));
  let diaAtual = '';
  for (const t of transacoes) {
    const { data, hora } = deDataHora(t.data_hora);
    if (data !== diaAtual) {
      diaAtual = data;
      areaLista.append(elemento('p', 'dia', data === hoje ? 'Hoje' : data === ontem ? 'Ontem' : rotuloDoDia(data)));
    }
    areaLista.append(t.futura ? itemFutura(t, porId[t.conta_id], hora) : itemDaLista(t, porId[t.conta_id], hora));
  }
}

// --- Modo "Por fatura" ---

async function carregarPorFatura(pedido) {
  const fatura = `${filtro.mes}-01`; // a fatura é identificada pelo 1º dia do mês em que fecha
  let consulta = banco.from('lancamentos').select('*')
    .eq('conta_id', filtro.fatura).eq('fatura', fatura)
    .order('data_hora', { ascending: false });
  for (const nome of ['categoria', 'tipo']) {
    if (filtro[nome]) consulta = consulta.eq(nome, filtro[nome]);
  }
  // As faturas do cartão inteiro: a situação (aberta, futura...) de uma depende das outras.
  const [itens, faturas] = await Promise.all([consulta, banco.from('faturas').select('*').eq('cartao_id', filtro.fatura)]);
  if (pedido !== ultimoPedido) return; // chegou depois de uma busca mais nova: descarta
  const erro = itens.error || faturas.error;
  if (erro) return mostrarFalhaNaLista(erro, carregar);

  areaLista.textContent = '';
  const linha = situacoesDasFaturas(faturas.data, agora().data).find((f) => f.fatura === fatura);
  if (linha) areaLista.append(resumoDaFatura(linha));
  if (itens.data.length === 0) {
    areaLista.append(elemento('p', 'ajuda', 'Nada nesta fatura.'));
    return;
  }
  desenharItens(itens.data.filter((t) => t.id !== excluindoId));
}

// '2026-12-11' → "11/12"
const diaMes = (data) => `${data.slice(8)}/${data.slice(5, 7)}`;

// O resumo no topo: total, fecha/vence, pago/falta e o botão que abre a tela da fatura (de onde se paga).
function resumoDaFatura(f) {
  const hoje = agora().data;
  const caixa = elemento('div', 'resumo');
  const titulo = elemento('div', 'linha');
  const nome = elemento('strong', '', `Fatura de ${nomeDoMes(filtro.mes)}`);
  nome.append(elemento('span', 'etiqueta', NOMES_SITUACAO[f.situacao]));
  titulo.append(nome);
  caixa.append(titulo, elemento('div', 'total', formatarReais(f.total)));
  const datas = elemento('div', 'linha');
  datas.append(elemento('span', '',
    `${f.fechamento < hoje ? 'Fechou' : 'Fecha'} ${diaMes(f.fechamento)} · ${f.vencimento < hoje ? 'Venceu' : 'Vence'} ${diaMes(f.vencimento)}`));
  const pago = elemento('div', 'linha');
  pago.append(elemento('span', '', `Pago ${formatarReais(f.pago)}`));
  if (f.restante > 0) pago.append(elemento('span', 'falta', `Falta ${formatarReais(f.restante)}`));
  else if (f.restante < 0) pago.append(elemento('span', 'falta', `Crédito ${formatarReais(-f.restante)}`));
  const abrir = elemento('button', 'botao-secundario', 'Abrir fatura ›');
  abrir.type = 'button';
  abrir.addEventListener('click', () => {
    const cartao = contas.find((c) => c.id === filtro.fatura);
    // Abre na fatura que está na tela (o mês de Transações), e não na atual do cartão.
    abrirFatura(cartao, contas.filter((c) => c.tipo === 'corrente'), carregar, `${filtro.mes}-01`);
  });
  caixa.append(datas, pago, abrir);
  return caixa;
}

const formatoDia = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: FUSO_FIXO });
const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: FUSO_FIXO });
// '2026-12' → "dezembro de 2026"
const nomeDoMes = (mes) => formatoMes.format(new Date(`${mes}-15T12:00:00-03:00`));

function redesenharFiltros() {
  desenharFiltros(document.querySelector('.filtros'));
}
// '2026-11-27' → "Sex, 27 nov" (meio-dia evita qualquer dúvida de fuso)
function rotuloDoDia(data) {
  const texto = formatoDia.format(new Date(`${data}T12:00:00-03:00`)).replaceAll('.', '').replace(' de ', ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// O desenho de uma transação na lista, sem o toque. Exportado: o Início mostra as últimas com ele.
export function itemDaTransacao(t, conta, hora) {
  const item = elemento('button', 'item');
  item.type = 'button';

  const sigla = siglaDaCategoria(t.categoria); // ícone da categoria, ou as iniciais
  // Selo no canto: a logo do banco da conta/cartão usado.
  if (conta) sigla.append(seloDaConta(conta));
  item.append(sigla);

  const info = elemento('span', 'info');
  const topo = elemento('span', 'topo');
  const nome = elemento('span', 'nome', t.titulo);
  // Etiquetas: "2/7" numa parcela, "Assinatura" numa cobrança de assinatura.
  if (t.parcelas > 1) nome.append(elemento('span', 'etiqueta', `${t.parcela}/${t.parcelas}`));
  if (t.assinatura_id) nome.append(elemento('span', 'etiqueta', 'Assinatura'));
  topo.append(nome);
  const entrada = t.tipo === 'entrada';
  topo.append(elemento('span', entrada ? 'valor entrada' : 'valor', `${entrada ? '+' : '−'} ${formatarReais(t.valor)}`));
  info.append(topo, elemento('span', 'det', `${t.categoria} · ${conta ? conta.descricao : '?'} · ${hora}`));
  item.append(info);
  return item;
}

// Na tela de Transações, tocar no item abre a compra para editar.
function itemDaLista(t, conta, hora) {
  const item = itemDaTransacao(t, conta, hora);
  item.addEventListener('click', () => abrirCompra(t));
  return item;
}

// Cobrança futura de assinatura: esmaecida; tocar abre a janela das assinaturas (onde se muda ou desativa).
function itemFutura(t, conta, hora) {
  const item = itemDaTransacao(t, conta, hora);
  item.classList.add('futura');
  item.querySelector('.nome').append(elemento('span', 'etiqueta', 'Futura'));
  item.addEventListener('click', () => abrirAssinaturas(contas, carregar));
  return item;
}

// A lista mostra parcelas; para editar, buscamos a compra inteira (valor total, data da compra).
async function abrirCompra(lancamento) {
  const { data, error } = await banco.from('transacoes').select('*').eq('id', lancamento.id).single();
  if (error) return mostrarFalhaNaLista(error, carregar);
  abrirFormulario(data, lancamento.parcela);
}

function estadoVazio(titulo, texto, rotuloBotao, acao) {
  const vazio = elemento('div', 'vazio');
  vazio.append(elemento('strong', '', titulo), elemento('p', '', texto));
  if (rotuloBotao) {
    const botao = elemento('button', 'botao-secundario', rotuloBotao);
    botao.type = 'button';
    botao.addEventListener('click', acao);
    vazio.append(botao);
  }
  return vazio;
}

function mostrarFalhaNaLista(error, tentarDeNovo) {
  areaLista.textContent = '';
  const botao = elemento('button', 'botao-secundario', 'Tentar de novo');
  botao.type = 'button';
  botao.addEventListener('click', tentarDeNovo);
  areaLista.append(elemento('p', 'login-erro', mensagemErro(error, 'Não foi possível carregar. Tente de novo.')), botao);
}

// --- Formulário ---

// parcela: qual parcela foi tocada na lista (só para o aviso "Parcela 2 de 7").
function abrirFormulario(transacao, parcela = 1, tipoNovo = 'saida') {
  if (!dialogo) criarDialogo();
  emEdicao = transacao;
  const form = dialogo.querySelector('form');
  form.reset();
  limparErros(dialogo);
  dialogo.querySelector('h3').textContent = transacao ? 'Editar' : 'Nova';
  dialogo.querySelector('.excluir').hidden = !transacao;
  const dica = dialogo.querySelector('.dica-segurar');
  dica.hidden = !transacao;
  if (transacao) {
    dica.textContent = transacao.parcelas > 1
      ? `Segure por 1 segundo. Exclui a compra inteira (${transacao.parcelas} parcelas). Isso não pode ser desfeito.`
      : 'Segure por 1 segundo. Isso não pode ser desfeito.';
  }

  // Aviso no topo: editar uma parcelada muda a compra toda; uma cobrança de assinatura, só ela.
  const aviso = dialogo.querySelector('.aviso');
  // Etapa 6: aporte/retirada de meta (meta_id) tem categoria e tipo travados (o banco também trava).
  const daMeta = Boolean(transacao?.meta_id);
  aviso.hidden = !(transacao && (transacao.parcelas > 1 || transacao.assinatura_id || daMeta));
  if (daMeta) aviso.textContent = `${transacao.tipo === 'saida' ? 'Aporte' : 'Retirada'} de meta. Categoria e tipo não mudam aqui.`;
  else if (transacao?.parcelas > 1) aviso.textContent = `Parcela ${parcela} de ${transacao.parcelas}. Salvar muda a compra toda.`;
  else if (transacao?.assinatura_id) aviso.textContent = 'Cobrança de assinatura. Salvar muda só esta cobrança.';
  // "Repetir" só ao criar: uma compra já lançada não vira assinatura.
  dialogo.querySelector('.campo-repetir').hidden = Boolean(transacao);

  // Lista de contas atualizada (pode ter mudado na tela de contas).
  const seletor = form.conta_id;
  seletor.replaceChildren(new Option('Escolha', ''), ...contas.map((c) => new Option(c.descricao, c.id)));
  // "Meta" fica fora das sugestões: é reservada para guardar/tirar dinheiro na tela de Metas.
  dialogo.querySelector('#categorias-sugeridas')
    .replaceChildren(...categorias.filter((c) => c.toLowerCase() !== 'meta').map((c) => new Option(c)));

  if (transacao) {
    const { data, hora } = deDataHora(transacao.data_hora);
    form.titulo.value = transacao.titulo;
    form.valor.value = centavosParaCampo(transacao.valor);
    form.data.value = data;
    form.hora.value = hora;
    seletor.value = transacao.conta_id;
    form.categoria.value = transacao.categoria;
    form.parcelas.value = transacao.parcelas > 1 ? transacao.parcelas : '';
  } else {
    const { data, hora } = agora();
    form.data.value = data;
    form.hora.value = hora;
    seletor.value = contas.some((c) => c.id === ultimaConta) ? ultimaConta : '';
  }
  escolherTipo(transacao ? transacao.tipo : tipoNovo);
  escolherRepetir(transacao?.parcelas > 1 ? 'parcelada' : 'nao');
  // readOnly = dá para ler e copiar, mas não editar; disabled = o botão não responde ao toque.
  form.categoria.readOnly = daMeta;
  for (const botao of dialogo.querySelectorAll('[data-tipo]')) botao.disabled = daMeta;
  dialogo.showModal();
}

// A conta escolhida é cartão de crédito?
const ehCartao = (id) => contas.find((c) => c.id === id)?.tipo === 'credito';

// Mostra o que cada opção de "Repetir" pede: Parcelas (parcelada) ou o dia da cobrança (assinatura).
function escolherRepetir(repetir) {
  const form = dialogo.querySelector('form');
  // Parcelar só no cartão: numa conta corrente o botão some e a escolha volta para "Não".
  // (Na edição de uma parcelada fica como está; se a conta virar corrente, o aviso de erro explica.)
  const cartao = ehCartao(form.conta_id.value);
  dialogo.querySelector('[data-repetir="parcelada"]').hidden = !cartao;
  if (repetir === 'parcelada' && !cartao && !emEdicao) repetir = 'nao';
  form.repetir.value = repetir;
  for (const botao of dialogo.querySelectorAll('[data-repetir]')) {
    botao.setAttribute('aria-pressed', String(botao.dataset.repetir === repetir));
  }
  const parcelada = repetir === 'parcelada';
  dialogo.querySelector('.campo-parcelas').hidden = !parcelada;
  // Sem o campo Parcelas, o valor ocupa a linha toda.
  dialogo.querySelector('.linha-valor').classList.toggle('linha2', parcelada);
  dialogo.querySelector('label[for="campo-valor"]').textContent = parcelada ? 'Valor total da compra' : 'Valor';
  dialogo.querySelector('label[for="campo-data"]').textContent =
    parcelada ? 'Data da compra' : repetir === 'assinatura' ? 'Primeira cobrança' : 'Data';
  const ajuda = dialogo.querySelector('.ajuda-assinatura');
  ajuda.hidden = repetir !== 'assinatura';
  const dia = Number(form.data.value.slice(8)) || '?';
  ajuda.textContent = `Cobra todo dia ${dia} até você desativar.`;
}

function escolherTipo(tipo) {
  dialogo.querySelector('form').tipo.value = tipo;
  for (const botao of dialogo.querySelectorAll('[data-tipo]')) {
    botao.setAttribute('aria-pressed', String(botao.dataset.tipo === tipo));
  }
}

function criarDialogo() {
  dialogo = document.createElement('dialog');
  dialogo.className = 'folha';
  dialogo.setAttribute('aria-labelledby', 'titulo-form-transacao');
  // HTML fixo (nada vindo do banco): pode usar innerHTML. As opções são preenchidas ao abrir.
  dialogo.innerHTML = `
    <form novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-form-transacao">Nova</h3>
      <p class="aviso" hidden></p>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <input type="hidden" name="tipo">
      <div class="segmento" role="group" aria-label="Tipo">
        <button type="button" data-tipo="saida">Saída</button>
        <button type="button" data-tipo="entrada">Entrada</button>
      </div>
      ${campo('titulo', 'Título', 'maxlength="60"')}
      <div class="linha-valor">
        ${campo('valor', 'Valor', 'inputmode="decimal" placeholder="0,00" autocomplete="off"')}
        <div class="campo campo-parcelas" hidden><label for="campo-parcelas">Parcelas</label>
          <input id="campo-parcelas" name="parcelas" inputmode="numeric" placeholder="2 a 48" autocomplete="off"></div>
      </div>
      <div class="linha2">
        ${campo('data', 'Data', 'type="date"')}
        ${campo('hora', 'Hora', 'type="time"')}
      </div>
      <div class="linha2">
        <div class="campo"><label for="campo-conta_id">Conta ou cartão</label>
          <select id="campo-conta_id" name="conta_id"></select></div>
        ${campo('categoria', 'Categoria', 'maxlength="30" list="categorias-sugeridas" autocomplete="off"')}
      </div>
      <div class="campo campo-repetir">
        <span class="rotulo-campo" id="rotulo-repetir">Repetir</span>
        <input type="hidden" name="repetir">
        <div class="segmento" role="group" aria-labelledby="rotulo-repetir">
          <button type="button" data-repetir="nao">Não</button>
          <button type="button" data-repetir="parcelada">Parcelada</button>
          <button type="button" data-repetir="assinatura">Assinatura</button>
        </div>
        <p class="ajuda ajuda-assinatura" hidden></p>
      </div>
      <div class="acoes">
        <button type="button" class="botao-secundario cancelar">Cancelar</button>
        <button type="submit" class="botao-principal salvar">Salvar</button>
      </div>
      <button type="button" class="excluir">Excluir</button>
      <p class="dica-segurar" hidden></p>
    </form>
    <datalist id="categorias-sugeridas"></datalist>`;
  document.body.append(dialogo);

  dialogo.querySelectorAll('.segmento').forEach(ligarDeslizante); // a pílula desliza entre as opções
  for (const botao of dialogo.querySelectorAll('[data-tipo]')) {
    botao.addEventListener('click', () => escolherTipo(botao.dataset.tipo));
  }
  for (const botao of dialogo.querySelectorAll('[data-repetir]')) {
    botao.addEventListener('click', () => escolherRepetir(botao.dataset.repetir));
  }
  // Trocar a conta ou a data atualiza "Parcelada" (só cartão) e o dia da assinatura.
  const form = dialogo.querySelector('form');
  form.conta_id.addEventListener('change', () => escolherRepetir(form.repetir.value));
  form.data.addEventListener('change', () => escolherRepetir(form.repetir.value));
  ligarFechamento(dialogo);
  dialogo.querySelector('form').addEventListener('submit', salvar);
  // Excluir é sem volta: só acontece se o botão for SEGURADO por ~1 segundo (segurar.js).
  ligarSegurar(dialogo.querySelector('.excluir'), excluir, { rotulo: 'Segure para excluir', mensagem: perguntaDeExcluir });
}

function lerFormulario() {
  const form = dialogo.querySelector('form');
  const dados = {};
  for (const entrada of form.querySelectorAll('input[name], select[name]')) dados[entrada.name] = entrada.value;
  return dados;
}

async function salvar(evento) {
  evento.preventDefault();
  const botao = dialogo.querySelector('.salvar');
  if (botao.disabled) return; // já está salvando (toque duplo)

  limparErros(dialogo);
  const dados = lerFormulario();
  dados.tipoConta = contas.find((c) => c.id === dados.conta_id)?.tipo;
  dados.nova = !emEdicao; // "Meta" é reservada só ao lançar (etapa 6)
  const { erros, registro } = validarTransacao(dados);
  if (!registro) {
    // Na edição o "Repetir" fica escondido; o erro dele (ex.: parcelada numa conta corrente) vai no topo.
    if (erros.repetir && emEdicao) mostrarErroGeral(dialogo, erros.repetir);
    return mostrarErrosDosCampos(dialogo, erros);
  }

  // "repetir" não é coluna do banco; o resto (com parcelas) vai para a tabela.
  const { repetir, ...linha } = registro;
  botao.textContent = 'Salvando…';
  const { error } = await enquantoSalva(dialogo, async () => {
    if (repetir === 'assinatura') {
      const resposta = await banco.from('assinaturas').insert({ conta_id: linha.conta_id, titulo: linha.titulo,
        valor: linha.valor, categoria: linha.categoria, inicio: linha.data_hora });
      if (!resposta.error) await cobrarAssinaturas(); // já lança a 1ª cobrança se ela for hoje ou antes
      return resposta;
    }
    const tabela = banco.from('transacoes');
    return emEdicao ? tabela.update(linha).eq('id', emEdicao.id) : tabela.insert(linha);
  });
  botao.textContent = 'Salvar';

  if (error) return mostrarErroGeral(dialogo, mensagemErro(error, 'Não foi possível salvar. Tente de novo.'));
  ultimaConta = registro.conta_id;
  juntarCategorias([registro.categoria]);
  // Se a transação salva é de outro mês (ou de outro dia que o filtrado), vamos até ela,
  // para ela não "sumir". Os filtros são redesenhados para incluir uma categoria nova.
  const { data, mes } = deDataHora(registro.data_hora);
  if (mes !== filtro.mes || (filtro.dia && filtro.dia !== data)) Object.assign(filtro, { mes, dia: '' });
  redesenharFiltros();
  dialogo.close();
  await carregar();
}

// A pergunta de confirmação (só aparece para quem usa leitor de tela, que não "segura" o botão).
const perguntaDeExcluir = () => (emEdicao.parcelas > 1
  ? `Excluir a compra inteira (${emEdicao.parcelas} parcelas)? Você terá alguns segundos para desfazer.`
  : `Excluir "${emEdicao.titulo}"? Você terá alguns segundos para desfazer.`);

// Excluir NÃO apaga na hora: a compra some da lista e um aviso com "Desfazer" fica na tela por ~5 s (desfazer.js).
// Só quando o pavio acaba (ou ao trocar de tela) a exclusão vai para o banco.
async function excluir() {
  const t = emEdicao;
  dialogo.close();
  excluindoId = t.id;
  carregar();
  avisarExclusao({
    texto: t.parcelas > 1 ? 'Compra parcelada excluída' : 'Compra excluída',
    aoDesfazer: () => { excluindoId = null; if (areaLista?.isConnected) carregar(); },
    aoExcluir: async () => {
      const { error } = await banco.from('transacoes').delete().eq('id', t.id);
      excluindoId = null;
      if (!areaLista?.isConnected) return;
      if (error) return mostrarFalhaNaLista(error, carregar);
      carregar();
    },
  });
}
