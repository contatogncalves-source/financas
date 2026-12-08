// metas.js — a tela de Metas: lista, meta aberta, nova/editar meta, guardar e tirar dinheiro.
//
// Por quê assim: os números de cada meta (guardado, falta, R$ por mês, situação, "volta para")
// vêm prontos da visão "metas_resumo" (sql/06_metas.sql). Guardar e tirar gravam TRANSAÇÕES comuns
// com a categoria "Meta" e o meta_id: assim o saldo, o "Saiu" e a fatura já contam com elas.
// O banco confere de novo (guardado nunca negativo, meta com dinheiro não exclui) e, se recusar,
// a frase dele aparece no formulário (mensagemErro mostra o P0001).
//
// Regra de segurança: textos do banco (nomes, contas) entram com textContent, nunca innerHTML.

import { banco } from './supabase.js';
import { formatarReais } from './dinheiro.js';
import { agora, deDataHora } from './datas.js';
import { itemDaTransacao } from './transacoes.js';
import { soltarConfete } from './confete.js';
import { ligarSegurar } from './segurar.js';
import { validarMeta, validarMovimento, ordenarMetas, notaDaMeta, progresso, comInvestimento, TIPOS_DE_META } from './metas-regras.js';
import { linhaComLiquido } from './carteira-regras.js';
import {
  elemento, campo, centavosParaCampo, mensagemErro, mostrarErroGeral, mostrarErrosDosCampos,
  limparErros, enquantoEspera, enquantoSalva, ligarFechamento,
} from './formulario.js';
import { esqueleto } from './esqueleto.js';

const FALHA = 'Não foi possível carregar. Tente de novo.';
const ROTULO_SITUACAO = { atrasada: 'Atrasada', concluida: 'Concluída' };

let areaLista;
let contas = [];
let cdbs = [];          // os CDBs da carteira (ativos) que podem ser ligados a uma meta
let ligacoes = {};      // id da meta → id do CDB ligado
let metas = [];
let aberta = null;      // a meta mostrada na folha "meta aberta" (linha de metas_resumo)
let emEdicao = null;    // a meta no formulário Editar, ou null em "Nova meta"
let movimento = null;   // 'aporte' ou 'retirada' no formulário Guardar/Tirar
let dialogoMeta, dialogoForm, dialogoMov;

export async function desenharMetas(tela) {
  tela.innerHTML = `
    <div class="topo-area">
      <h1 class="titulo-grande">Metas</h1>
      <button type="button" class="botao-principal botao-novo">+ Nova meta</button>
    </div>
    <div class="lista-metas" aria-live="polite"></div>`;
  areaLista = tela.querySelector('.lista-metas');
  tela.querySelector('.botao-novo').addEventListener('click', () => abrirFormulario(null));
  await carregar();
}

// --- Lista ---

async function carregar() {
  areaLista.replaceChildren(esqueleto(3));
  const [respMetas, respContas, respLigacoes, respCdbs, respCarteira, respMovs] = await Promise.all([
    banco.from('metas_resumo').select('*'),
    banco.from('contas').select('*').order('criado_em'),
    banco.from('metas').select('id,ativo_id'),
    banco.from('ativos').select('id,codigo').eq('tipo', 'cdb').order('codigo'),
    banco.rpc('carteira'),
    banco.from('movimentos').select('ativo_id,tipo,valor,data_hora'),
  ]);
  if (!areaLista.isConnected) return; // saiu da tela enquanto carregava
  const error = respMetas.error || respContas.error;
  if (error) {
    areaLista.textContent = '';
    const botao = elemento('button', 'botao-secundario', 'Tentar de novo');
    botao.type = 'button';
    botao.addEventListener('click', carregar);
    areaLista.append(elemento('p', 'login-erro', mensagemErro(error, FALHA)), botao);
    return;
  }
  contas = respContas.data;
  // CDB ligado: se a leitura dele falhar, a meta aparece só com o guardado à mão (não trava a tela).
  cdbs = respCdbs.data ?? [];
  ligacoes = Object.fromEntries((respLigacoes.data ?? []).filter((l) => l.ativo_id).map((l) => [l.id, l.ativo_id]));
  const hoje = agora().data;
  // O CDB entra na meta pelo valor LÍQUIDO (IR e IOF), o mesmo que Investimentos mostra. Sem movimentos lidos: fica o bruto.
  const movsDoCdb = (id) => (respMovs.data ?? []).filter((m) => m.ativo_id === id);
  const valorDoCdb = Object.fromEntries((respCarteira.data ?? []).map((l) => [l.ativo_id,
    (!l.sem_preco && cdbs.some((c) => c.id === l.ativo_id) ? linhaComLiquido(l, movsDoCdb(l.ativo_id), hoje) : l).valor_atual ?? 0]));
  metas = ordenarMetas(respMetas.data.map((m) => {
    const cdb = cdbs.find((c) => c.id === ligacoes[m.id]);
    return cdb ? { ...comInvestimento(m, valorDoCdb[cdb.id] ?? 0, hoje), cdb: cdb.codigo, ativo_id: cdb.id } : { ...m, guardadoAMao: m.guardado, investido: 0, ativo_id: null };
  }));
  desenharLista();
  // A folha da meta aberta acompanha a versão nova (depois de guardar, tirar ou editar).
  if (aberta && dialogoMeta?.open) {
    const nova = metas.find((m) => m.id === aberta.id);
    if (nova) abrirMeta(nova); else dialogoMeta.close();
  }
}

function desenharLista() {
  areaLista.textContent = '';
  if (!metas.length) {
    const vazio = elemento('div', 'vazio');
    vazio.append(elemento('strong', '', 'Crie sua primeira meta'),
      elemento('p', '', 'Separe dinheiro para uma viagem, uma reserva ou uma compra e veja quanto guardar por mês.'));
    areaLista.append(vazio);
    return;
  }
  for (const m of metas) areaLista.append(itemDaMeta(m));
}

// Barra de progresso: uma faixa cinza com outra escura por cima, na largura do guardado.
function barra(m) {
  const fundo = elemento('div', 'barra');
  const cheio = elemento('span');
  // concluída mostra a barra cheia, mesmo se o dinheiro já foi usado
  const concluida = m.situacao === 'concluida';
  cheio.style.width = `${concluida && !m.cdb ? 100 : progresso(m.guardadoAMao, m.valor)}%`;
  fundo.append(cheio);
  // CDB ligado: uma faixa verde depois da escura, na largura do que está no CDB (junto, nunca passa de 100%)
  if (m.cdb) {
    const noCdb = elemento('span', 'no-cdb');
    noCdb.style.width = `${Math.min(progresso(m.investido, m.valor), 100 - progresso(m.guardadoAMao, m.valor))}%`;
    fundo.append(noCdb);
  }
  return fundo;
}

function itemDaMeta(m) {
  const item = elemento('button', `meta${m.situacao === 'concluida' ? ' concluida' : ''}`);
  item.type = 'button';
  const topo = elemento('span', 'topo');
  const nome = elemento('span', 'nome', m.nome);
  if (ROTULO_SITUACAO[m.situacao]) nome.append(elemento('span', 'etiqueta', ROTULO_SITUACAO[m.situacao]));
  topo.append(nome, elemento('span', 'tipo', m.tipo));
  const selo = m.cdb ? elemento('span', 'selo-cdb', `CDB ${m.cdb}`) : null;
  if (selo) item.append(selo);
  item.append(topo, barra(m),
    elemento('span', 'valores', `${formatarReais(m.guardado)} de ${formatarReais(m.valor)}`),
    elemento('span', 'nota', notaDaMeta(m)));
  item.addEventListener('click', () => abrirMeta(m));
  return item;
}

// --- Meta aberta ---

const diaMesAno = (data) => `${data.slice(8)}/${data.slice(5, 7)}/${data.slice(0, 4)}`;
const nomeDaConta = (id) => contas.find((c) => c.id === id)?.descricao ?? '?';

async function abrirMeta(m) {
  if (!dialogoMeta) criarDialogoMeta();
  aberta = m;
  limparErros(dialogoMeta);
  dialogoMeta.querySelector('h3').textContent = m.nome;
  dialogoMeta.querySelector('.sub').textContent =
    `${m.tipo} · prazo ${diaMesAno(m.prazo)} · sai do ${nomeDaConta(m.conta_id)}`;
  dialogoMeta.querySelector('.barra-lugar').replaceChildren(barra(m));
  // Concluída: "falta" não faz mais sentido (o dinheiro pode já ter sido usado); mostra quando concluiu.
  const concluida = m.situacao === 'concluida';
  const numeros = [
    ['Guardado', formatarReais(m.guardado)],
    ['Meta', formatarReais(m.valor)],
    // concluída só pelo CDB não tem data (o banco não sabe do CDB)
    concluida ? ['Concluída', m.concluida_em ? diaMesAno(deDataHora(m.concluida_em).data) : 'pelo CDB'] : ['Falta', formatarReais(m.falta)],
    m.situacao === 'aberta' ? ['Por mês', formatarReais(m.por_mes)] : ['Situação', ROTULO_SITUACAO[m.situacao]],
  ];
  dialogoMeta.querySelector('.numeros').replaceChildren(...numeros.map(([rotulo, valor]) => {
    const caixa = elemento('div');
    caixa.append(elemento('small', '', rotulo), elemento('strong', '', valor));
    return caixa;
  }));
  // Tirar só com dinheiro guardado à mão (o do CDB só se resgata em Investimentos).
  dialogoMeta.querySelector('.tirar').hidden = !(m.guardadoAMao > 0);
  const ligado = dialogoMeta.querySelector('.ligado');
  ligado.hidden = !m.cdb;
  if (m.cdb) ligado.textContent = `À mão ${formatarReais(m.guardadoAMao)} · no CDB ${m.cdb} ${formatarReais(m.investido)}`;
  if (!dialogoMeta.open) dialogoMeta.showModal();

  const historico = dialogoMeta.querySelector('.historico');
  historico.textContent = 'Carregando…';
  const { data, error } = await banco.from('transacoes').select('*')
    .eq('meta_id', m.id).order('data_hora', { ascending: false });
  if (aberta?.id !== m.id) return; // já abriu outra meta
  if (error) { historico.replaceChildren(elemento('p', 'login-erro', mensagemErro(error, FALHA))); return; }
  if (!data.length) { historico.replaceChildren(elemento('p', 'vazio-mini', 'Nada guardado ainda.')); return; }
  const porId = Object.fromEntries(contas.map((c) => [c.id, c]));
  historico.replaceChildren(...data.map((t) => {
    const { data: dia, hora } = deDataHora(t.data_hora);
    const item = itemDaTransacao(t, porId[t.conta_id], `${dia.slice(8)}/${dia.slice(5, 7)} ${hora}`);
    item.disabled = true; // só para ver: editar um aporte é em Transações
    return item;
  }));
}

function criarDialogoMeta() {
  dialogoMeta = document.createElement('dialog');
  dialogoMeta.className = 'folha';
  dialogoMeta.setAttribute('aria-labelledby', 'titulo-meta-aberta');
  dialogoMeta.innerHTML = `
    <form method="dialog" novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-meta-aberta"></h3>
      <p class="sub"></p>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <div class="barra-lugar"></div>
      <p class="ajuda ligado" hidden></p>
      <div class="numeros"></div>
      <div class="botoes-meta">
        <button type="button" class="botao-secundario guardar">Guardar</button>
        <button type="button" class="botao-secundario tirar">Tirar</button>
        <button type="button" class="botao-secundario editar">Editar</button>
      </div>
      <p class="subtitulo">Histórico</p>
      <div class="historico"></div>
      <div class="acoes"><button type="button" class="botao-secundario cancelar">Fechar</button></div>
      <button type="button" class="excluir">Excluir meta</button>
      <p class="dica-segurar">Segure por 1 segundo. Os aportes e as retiradas continuam em Transações. Só dá para excluir uma meta sem dinheiro guardado.</p>
    </form>`;
  document.body.append(dialogoMeta);
  ligarFechamento(dialogoMeta);
  dialogoMeta.addEventListener('close', () => { aberta = null; });
  dialogoMeta.querySelector('.guardar').addEventListener('click', () => abrirMovimento('aporte'));
  dialogoMeta.querySelector('.tirar').addEventListener('click', () => abrirMovimento('retirada'));
  dialogoMeta.querySelector('.editar').addEventListener('click', () => abrirFormulario(aberta));
  // Excluir é sem volta: só acontece se o botão for SEGURADO por ~1 segundo (segurar.js).
  ligarSegurar(dialogoMeta.querySelector('.excluir'), excluirMeta, {
    rotulo: 'Segure para excluir', mensagem: () => `Excluir a meta "${aberta.nome}"? Os aportes e as retiradas continuam em Transações.`,
  });
}

async function excluirMeta() {
  const m = aberta;
  limparErros(dialogoMeta);
  // Com dinheiro guardado, nem pergunta (o banco também recusaria).
  if (m.guardadoAMao > 0) {
    return mostrarErroGeral(dialogoMeta, `Esta meta ainda tem ${formatarReais(m.guardadoAMao)} guardados. Tire o dinheiro antes.`);
  }
  const { error } = await enquantoEspera(dialogoMeta, () => banco.from('metas').delete().eq('id', m.id));
  if (error) return mostrarErroGeral(dialogoMeta, mensagemErro(error, 'Não foi possível excluir. Tente de novo.'));
  dialogoMeta.close();
  await carregar();
}

// --- Nova / Editar meta ---

function abrirFormulario(meta) {
  if (!dialogoForm) criarDialogoForm();
  emEdicao = meta;
  const form = dialogoForm.querySelector('form');
  form.reset();
  limparErros(dialogoForm);
  dialogoForm.querySelector('h3').textContent = meta ? 'Editar meta' : 'Nova meta';
  form.conta_id.replaceChildren(new Option('Escolha', ''), ...contas.map((c) => new Option(c.descricao, c.id)));
  // CDBs que ainda não estão em outra meta (um CDB só conta em uma meta).
  const ocupados = new Set(Object.entries(ligacoes).filter(([metaId]) => metaId !== meta?.id).map(([, a]) => a));
  form.ativo_id.replaceChildren(new Option('Nenhum', ''), ...cdbs.filter((c) => !ocupados.has(c.id)).map((c) => new Option(`CDB ${c.codigo}`, c.id)));
  dialogoForm.querySelector('.campo-ativo').hidden = form.ativo_id.options.length < 2; // sem CDB livre, o campo some
  if (meta) {
    form.nome.value = meta.nome;
    form.tipo.value = meta.tipo;
    form.valor.value = centavosParaCampo(meta.valor);
    form.prazo.value = meta.prazo;
    form.conta_id.value = meta.conta_id;
    form.ativo_id.value = meta.ativo_id ?? '';
  } else if (contas.length === 1) {
    form.conta_id.value = contas[0].id;
  }
  dialogoForm.showModal();
}

function criarDialogoForm() {
  dialogoForm = document.createElement('dialog');
  dialogoForm.className = 'folha';
  dialogoForm.setAttribute('aria-labelledby', 'titulo-form-meta');
  dialogoForm.innerHTML = `
    <form novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-form-meta">Nova meta</h3>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      ${campo('nome', 'Nome', 'maxlength="40"')}
      ${campo('tipo', 'Tipo', 'maxlength="30" list="tipos-de-meta" autocomplete="off"')}
      <div class="linha2">
        ${campo('valor', 'Valor da meta', 'inputmode="decimal" placeholder="0,00"')}
        ${campo('prazo', 'Prazo', 'type="date"')}
      </div>
      <div class="campo"><label for="campo-conta-meta">De onde costuma sair</label>
        <select id="campo-conta-meta" name="conta_id"></select></div>
      <div class="campo campo-ativo"><label for="campo-ativo-meta">Investimento ligado</label>
        <select id="campo-ativo-meta" name="ativo_id"></select>
        <p class="ajuda">O valor do CDB entra no guardado da meta e cresce com o rendimento.</p></div>
      <div class="acoes">
        <button type="button" class="botao-secundario cancelar">Cancelar</button>
        <button type="submit" class="botao-principal salvar">Salvar</button>
      </div>
    </form>
    <datalist id="tipos-de-meta">${TIPOS_DE_META.map((t) => `<option value="${t}">`).join('')}</datalist>`;
  document.body.append(dialogoForm);
  ligarFechamento(dialogoForm);
  dialogoForm.querySelector('form').addEventListener('submit', salvarMeta);
}

async function salvarMeta(evento) {
  evento.preventDefault();
  const botao = dialogoForm.querySelector('.salvar');
  if (botao.disabled) return; // toque duplo
  limparErros(dialogoForm);
  const form = dialogoForm.querySelector('form');
  const { erros, registro } = validarMeta({
    nome: form.nome.value, tipo: form.tipo.value, valor: form.valor.value, prazo: form.prazo.value, conta_id: form.conta_id.value,
  });
  if (!registro) return mostrarErrosDosCampos(dialogoForm, erros);
  // só manda a coluna quando há o que gravar (sem o SQL 15 rodado, salvar sem CDB continua funcionando)
  if (form.ativo_id.value || emEdicao?.ativo_id) registro.ativo_id = form.ativo_id.value || null;
  botao.textContent = 'Salvando…';
  const { error } = await enquantoSalva(dialogoForm, () => (emEdicao
    ? banco.from('metas').update(registro).eq('id', emEdicao.id)
    : banco.from('metas').insert(registro)));
  botao.textContent = 'Salvar';
  if (error) return mostrarErroGeral(dialogoForm, mensagemErro(error, 'Não foi possível salvar. Tente de novo.'));
  dialogoForm.close();
  await carregar();
}

// --- Guardar / Tirar ---

function abrirMovimento(tipo) {
  if (!dialogoMov) criarDialogoMov();
  movimento = tipo;
  const m = aberta;
  const form = dialogoMov.querySelector('form');
  form.reset();
  limparErros(dialogoMov);
  const guardar = tipo === 'aporte';
  dialogoMov.querySelector('h3').textContent = guardar ? 'Guardar' : 'Tirar';
  dialogoMov.querySelector('.sub').textContent =
    `${m.nome} · ${guardar ? `falta ${formatarReais(m.falta)}` : `guardado ${formatarReais(m.guardadoAMao)}`}`;
  const { data, hora } = agora();
  form.data.value = data;
  form.hora.value = hora;
  // As duas escolhem a conta: Guardar já vem com a conta padrão da meta; Tirar, com a do último aporte
  // (Gustavo pode trocar). Devolver para um cartão vira crédito na fatura.
  dialogoMov.querySelector('.rotulo-conta-mov').textContent = guardar ? 'Sai de' : 'Volta para';
  dialogoMov.querySelector('.ajuda-mov').textContent = guardar
    ? 'Sai como uma saída "Meta". No cartão, entra na fatura.'
    : 'A conta do último aporte vem marcada. No cartão, vira crédito na fatura.';
  form.conta_id.replaceChildren(...contas.map((c) => new Option(c.descricao, c.id)));
  form.conta_id.value = guardar ? m.conta_id : (m.volta_para ?? m.conta_id);
  dialogoMov.showModal();
}

function criarDialogoMov() {
  dialogoMov = document.createElement('dialog');
  dialogoMov.className = 'folha';
  dialogoMov.setAttribute('aria-labelledby', 'titulo-mov');
  dialogoMov.innerHTML = `
    <form novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-mov">Guardar</h3>
      <p class="sub"></p>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      ${campo('valor', 'Valor', 'inputmode="decimal" placeholder="0,00"', 'mov')}
      <div class="linha2">
        ${campo('data', 'Data', 'type="date"', 'mov')}
        ${campo('hora', 'Hora', 'type="time"', 'mov')}
      </div>
      <div class="campo campo-conta-mov"><label for="campo-conta-mov" class="rotulo-conta-mov">Sai de</label>
        <select id="campo-conta-mov" name="conta_id"></select></div>
      <p class="ajuda ajuda-mov">Sai como uma saída "Meta". No cartão, entra na fatura.</p>
      <div class="acoes">
        <button type="button" class="botao-secundario cancelar">Cancelar</button>
        <button type="submit" class="botao-principal salvar">Salvar</button>
      </div>
    </form>`;
  document.body.append(dialogoMov);
  ligarFechamento(dialogoMov);
  dialogoMov.querySelector('form').addEventListener('submit', salvarMovimento);
}

async function salvarMovimento(evento) {
  evento.preventDefault();
  const botao = dialogoMov.querySelector('.salvar');
  if (botao.disabled) return;
  limparErros(dialogoMov);
  const m = aberta;
  const form = dialogoMov.querySelector('form');
  const r = validarMovimento(
    { valor: form.valor.value, data: form.data.value, hora: form.hora.value, conta_id: form.conta_id.value },
    { tipo: movimento, guardado: m.guardadoAMao },
  );
  if (Object.keys(r.erros).length) return mostrarErrosDosCampos(dialogoMov, r.erros);
  const guardar = movimento === 'aporte';
  const registro = {
    tipo: guardar ? 'saida' : 'entrada',
    categoria: 'Meta',
    // slice(0, 60): o título da transação tem até 60 letras (o nome da meta, até 40).
    titulo: `${guardar ? 'Aporte' : 'Retirada'} · ${m.nome}`.slice(0, 60),
    valor: r.valor,
    data_hora: r.data_hora,
    conta_id: form.conta_id.value,
    meta_id: m.id,
    parcelas: 1,
  };
  botao.textContent = 'Salvando…';
  const eraConcluida = m.situacao === 'concluida';
  const { error } = await enquantoSalva(dialogoMov, () => banco.from('transacoes').insert(registro));
  botao.textContent = 'Salvar';
  if (error) return mostrarErroGeral(dialogoMov, mensagemErro(error, 'Não foi possível salvar. Tente de novo.'));
  dialogoMov.close();
  await carregar(); // redesenha a lista e a meta aberta
  // Guardou o que faltava: o banco marcou a meta como concluída agora. Confete, uma vez por conclusão.
  if (guardar && !eraConcluida && metas.find((x) => x.id === m.id)?.situacao === 'concluida') {
    soltarConfete(`Meta ${m.nome} atingida`);
  }
}
