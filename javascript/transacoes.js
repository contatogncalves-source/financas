// transacoes.js — a tela "Transações": filtros, histórico por dia, lançar, editar e excluir.
//
// Por quê assim: a lista é sempre uma consulta ao banco com os filtros escolhidos (mês ou dia,
// conta, categoria, tipo). Os limites de data são montados no fuso de São Paulo (datas.js),
// para uma compra às 23:30 do dia 30 não cair no dia seguinte.
// O formulário reaproveita as peças de formulario.js, as mesmas da tela de contas.

import { banco } from './supabase.js';
import { formatarReais } from './dinheiro.js';
import { validarTransacao, CATEGORIAS_PADRAO, qualVazio } from './transacoes-regras.js';
import { intervaloDoMes, intervaloDoDia, deDataHora, agora, FUSO_FIXO } from './datas.js';
import { logoDoBanco } from './bancos.js';
import {
  elemento, campo, centavosParaCampo, mensagemErro, mostrarErroGeral,
  mostrarErrosDosCampos, limparErros, enquantoEspera, ligarFechamento,
} from './formulario.js';

// Filtro escolhido: vale enquanto o app está aberto (volta ao mês atual ao reabrir).
const filtro = { mes: agora().mes, dia: '', conta_id: '', categoria: '', tipo: '' };
let contas = [];        // contas e cartões cadastrados (para o filtro, o formulário e os selos)
let categorias = [];    // padrão + as que já foram usadas
let ultimaConta = '';   // a última conta usada no formulário, para já vir escolhida
let areaLista, dialogo, emEdicao;
let ultimoPedido = 0;  // número da busca mais recente (respostas atrasadas de buscas antigas são ignoradas)

// Ponto de entrada: o app.js chama isto quando a tela é "transacoes".
export async function desenharTransacoes(tela) {
  if (!filtro.dia && !filtro.conta_id && !filtro.categoria && !filtro.tipo) filtro.mes = agora().mes;
  tela.innerHTML = `
    <div class="topo-area">
      <h1 class="titulo-grande">Transações</h1>
      <button type="button" class="botao-principal botao-novo">+ Nova</button>
    </div>
    <div class="filtros"></div>
    <div class="lista-transacoes" aria-live="polite">Carregando…</div>`;
  areaLista = tela.querySelector('.lista-transacoes');
  const botaoNova = tela.querySelector('.botao-novo');
  botaoNova.addEventListener('click', () => abrirFormulario(null));

  // Promise.all = faz as duas buscas ao mesmo tempo e espera as duas.
  const [respContas, respCategorias] = await Promise.all([
    banco.from('contas').select('id, descricao, banco, tipo').order('criado_em'),
    banco.from('transacoes').select('categoria'),
  ]);
  const erro = respContas.error || respCategorias.error;
  if (erro) return mostrarFalhaNaLista(erro, () => desenharTransacoes(tela));

  contas = respContas.data;
  // new Set = conjunto sem repetidos (como set() no Python); ... espalha os itens numa lista.
  categorias = [...new Set([...CATEGORIAS_PADRAO, ...respCategorias.data.map((t) => t.categoria)])];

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

// --- Filtros ---

function desenharFiltros(area) {
  // Valores do banco (descrição, categoria) entram como textContent/value, nunca como HTML.
  area.innerHTML = `
    <input type="month" class="filtro-mes" aria-label="Mês">
    <button type="button" class="chip leve botao-filtros" aria-expanded="false" aria-controls="filtros-extra">Filtros</button>
    <div class="filtros-extra" id="filtros-extra">
      <select class="filtro-conta" aria-label="Conta ou cartão"><option value="">Todas as contas</option></select>
      <select class="filtro-categoria" aria-label="Categoria"><option value="">Todas as categorias</option></select>
      <select class="filtro-tipo" aria-label="Tipo">
        <option value="">Entradas e saídas</option><option value="saida">Só saídas</option><option value="entrada">Só entradas</option>
      </select>
      <input type="date" class="filtro-dia" aria-label="Dia específico">
      <button type="button" class="botao-secundario limpar-filtros">Limpar filtros</button>
    </div>`;
  for (const c of contas) area.querySelector('.filtro-conta').append(new Option(c.descricao, c.id));
  for (const cat of categorias) area.querySelector('.filtro-categoria').append(new Option(cat, cat));

  const campos = {
    mes: area.querySelector('.filtro-mes'), dia: area.querySelector('.filtro-dia'),
    conta_id: area.querySelector('.filtro-conta'), categoria: area.querySelector('.filtro-categoria'),
    tipo: area.querySelector('.filtro-tipo'),
  };
  const botao = area.querySelector('.botao-filtros');
  const extra = area.querySelector('.filtros-extra');

  // Mostra os valores atuais do filtro e o número de filtros escolhidos no botão.
  function atualizar() {
    for (const [nome, entrada] of Object.entries(campos)) entrada.value = filtro[nome];
    const escolhidos = ['dia', 'conta_id', 'categoria', 'tipo'].filter((n) => filtro[n]).length;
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
  botao.addEventListener('click', () => {
    const aberto = extra.classList.toggle('aberto');
    botao.setAttribute('aria-expanded', String(aberto));
  });
  area.querySelector('.limpar-filtros').addEventListener('click', () => { limparFiltros(); atualizar(); carregar(); });
  atualizar();
}

function limparFiltros() {
  Object.assign(filtro, { mes: agora().mes, dia: '', conta_id: '', categoria: '', tipo: '' });
}

// --- Lista ---

async function carregar() {
  const pedido = ++ultimoPedido;
  areaLista.textContent = 'Carregando…';
  const { inicio, fim } = filtro.dia ? intervaloDoDia(filtro.dia) : intervaloDoMes(filtro.mes);
  // gte = "maior ou igual", lt = "menor que": do início (incluso) até o fim (fora).
  let consulta = banco.from('transacoes').select('*')
    .gte('data_hora', inicio).lt('data_hora', fim)
    .order('data_hora', { ascending: false });
  for (const nome of ['conta_id', 'categoria', 'tipo']) {
    if (filtro[nome]) consulta = consulta.eq(nome, filtro[nome]);
  }
  const { data, error } = await consulta;
  if (pedido !== ultimoPedido) return; // chegou depois de uma busca mais nova: descarta
  if (error) return mostrarFalhaNaLista(error, carregar);
  await desenharLista(data, pedido);
}

async function desenharLista(transacoes, pedido) {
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
    areaLista.append(itemDaLista(t, porId[t.conta_id], hora));
  }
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

function itemDaLista(t, conta, hora) {
  const item = elemento('button', 'item');
  item.type = 'button';

  const sigla = elemento('span', 'sigla', t.categoria.slice(0, 2).toUpperCase());
  // Selo no canto: a logo do banco da conta/cartão usado (ou as iniciais, se não houver logo).
  const selo = elemento('span', 'selo');
  if (conta) {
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
    sigla.append(selo);
  }
  item.append(sigla);

  const info = elemento('span', 'info');
  const topo = elemento('span', 'topo');
  topo.append(elemento('span', 'nome', t.titulo));
  const entrada = t.tipo === 'entrada';
  topo.append(elemento('span', entrada ? 'valor entrada' : 'valor', `${entrada ? '+' : '−'} ${formatarReais(t.valor)}`));
  info.append(topo, elemento('span', 'det', `${t.categoria} · ${conta ? conta.descricao : '?'} · ${hora}`));
  item.append(info);

  item.addEventListener('click', () => abrirFormulario(t));
  return item;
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

function abrirFormulario(transacao) {
  if (!dialogo) criarDialogo();
  emEdicao = transacao;
  const form = dialogo.querySelector('form');
  form.reset();
  limparErros(dialogo);
  dialogo.querySelector('h3').textContent = transacao ? 'Editar' : 'Nova';
  dialogo.querySelector('.excluir').hidden = !transacao;

  // Lista de contas atualizada (pode ter mudado na tela de contas).
  const seletor = form.conta_id;
  seletor.replaceChildren(new Option('Escolha', ''), ...contas.map((c) => new Option(c.descricao, c.id)));
  dialogo.querySelector('#categorias-sugeridas')
    .replaceChildren(...categorias.map((c) => new Option(c)));

  if (transacao) {
    const { data, hora } = deDataHora(transacao.data_hora);
    form.titulo.value = transacao.titulo;
    form.valor.value = centavosParaCampo(transacao.valor);
    form.data.value = data;
    form.hora.value = hora;
    seletor.value = transacao.conta_id;
    form.categoria.value = transacao.categoria;
  } else {
    const { data, hora } = agora();
    form.data.value = data;
    form.hora.value = hora;
    seletor.value = contas.some((c) => c.id === ultimaConta) ? ultimaConta : '';
  }
  escolherTipo(transacao ? transacao.tipo : 'saida');
  dialogo.showModal();
}

function escolherTipo(tipo) {
  dialogo.querySelector('form').tipo.value = tipo;
  for (const botao of dialogo.querySelectorAll('.segmento button')) {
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
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <input type="hidden" name="tipo">
      <div class="segmento" role="group" aria-label="Tipo">
        <button type="button" data-tipo="saida">Saída</button>
        <button type="button" data-tipo="entrada">Entrada</button>
      </div>
      ${campo('titulo', 'Título', 'maxlength="60"')}
      ${campo('valor', 'Valor', 'inputmode="decimal" placeholder="0,00" autocomplete="off"')}
      <div class="linha2">
        ${campo('data', 'Data', 'type="date"')}
        ${campo('hora', 'Hora', 'type="time"')}
      </div>
      <div class="linha2">
        <div class="campo"><label for="campo-conta_id">Conta ou cartão</label>
          <select id="campo-conta_id" name="conta_id"></select></div>
        ${campo('categoria', 'Categoria', 'maxlength="30" list="categorias-sugeridas" autocomplete="off"')}
      </div>
      <div class="acoes">
        <button type="button" class="botao-secundario cancelar">Cancelar</button>
        <button type="submit" class="botao-principal salvar">Salvar</button>
      </div>
      <button type="button" class="excluir">Excluir</button>
    </form>
    <datalist id="categorias-sugeridas"></datalist>`;
  document.body.append(dialogo);

  for (const botao of dialogo.querySelectorAll('.segmento button')) {
    botao.addEventListener('click', () => escolherTipo(botao.dataset.tipo));
  }
  ligarFechamento(dialogo);
  dialogo.querySelector('form').addEventListener('submit', salvar);
  dialogo.querySelector('.excluir').addEventListener('click', excluir);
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
  const { erros, registro } = validarTransacao(lerFormulario());
  if (!registro) return mostrarErrosDosCampos(dialogo, erros);

  botao.textContent = 'Salvando…';
  const { error } = await enquantoEspera(dialogo, () => {
    const tabela = banco.from('transacoes');
    return emEdicao ? tabela.update(registro).eq('id', emEdicao.id) : tabela.insert(registro);
  });
  botao.textContent = 'Salvar';

  if (error) return mostrarErroGeral(dialogo, mensagemErro(error, 'Não foi possível salvar. Tente de novo.'));
  ultimaConta = registro.conta_id;
  if (!categorias.includes(registro.categoria)) categorias.push(registro.categoria);
  // Se a transação salva é de outro mês (ou de outro dia que o filtrado), vamos até ela,
  // para ela não "sumir". Os filtros são redesenhados para incluir uma categoria nova.
  const { data, mes } = deDataHora(registro.data_hora);
  if (mes !== filtro.mes || (filtro.dia && filtro.dia !== data)) Object.assign(filtro, { mes, dia: '' });
  redesenharFiltros();
  dialogo.close();
  await carregar();
}

async function excluir() {
  if (!confirm(`Excluir "${emEdicao.titulo}"? Isso não pode ser desfeito.`)) return;
  const { error } = await enquantoEspera(dialogo, () => banco.from('transacoes').delete().eq('id', emEdicao.id));
  if (error) return mostrarErroGeral(dialogo, mensagemErro(error, 'Não foi possível excluir. Tente de novo.'));
  dialogo.close();
  await carregar();
}
