// assinaturas.js — lança as cobranças de assinatura e mostra a lista "Assinaturas".
//
// Por quê assim: quem calcula quais cobranças faltam é o banco (função cobrar_assinaturas() em
// sql/03_faturas.sql). O app só pede "cobre o que faltar" ao abrir as telas. Se dois aparelhos
// pedirem juntos, o banco ignora a cobrança repetida, então chamar a mais não faz mal.
// Na lista dá para mudar título, valor, categoria, cartão/conta e dia da cobrança (valem para as PRÓXIMAS cobranças) e desativar.

import { banco } from './supabase.js';
import { formatarReais } from './dinheiro.js';
import { validarTransacao } from './transacoes-regras.js';
import { deDataHora } from './datas.js';
import { novoInicio, lerDiaDaCobranca } from './assinaturas-regras.js';
import { ligarSegurar } from './segurar.js';
import {
  elemento, campo, centavosParaCampo, mensagemErro, mostrarErroGeral, mostrarErrosDosCampos,
  limparErros, enquantoEspera, enquantoSalva, ligarFechamento, seloDaConta,
} from './formulario.js';
import { esqueleto } from './esqueleto.js';
import { siglaDaCategoria } from './categorias.js';

let emAndamento = null; // a chamada em curso, para duas telas não pedirem ao mesmo tempo
let dialogoLista, dialogoEdicao, emEdicao, contasPorId, avisarMudanca;

// Pede ao banco para lançar as cobranças que já chegaram. Sem internet, só avisa no console:
// a próxima vez que o app abrir, tenta de novo.
export function cobrarAssinaturas() {
  // ??= = só cria a chamada se não houver uma em andamento
  emAndamento ??= banco.rpc('cobrar_assinaturas')
    .then(({ error }) => { if (error) console.warn('Não foi possível lançar as assinaturas:', error.message); })
    .finally(() => { emAndamento = null; });
  return emAndamento;
}

// contas: [{ id, descricao, banco, tipo }]; aoMudar: chamada depois de salvar ou desativar.
export function abrirAssinaturas(contas, aoMudar) {
  contasPorId = Object.fromEntries(contas.map((c) => [c.id, c]));
  avisarMudanca = aoMudar;
  if (!dialogoLista) criarDialogos();
  dialogoLista.showModal();
  carregarLista();
}

// "todo dia 15", pelo dia da primeira cobrança (no fuso de São Paulo)
const diaDaCobranca = (inicio) => `todo dia ${Number(deDataHora(inicio).data.slice(8))}`;

async function carregarLista() {
  const area = dialogoLista.querySelector('.lista-assinaturas');
  area.replaceChildren(esqueleto(3));
  // order duas vezes = primeiro as ativas (true antes de false), depois as mais antigas
  const { data, error } = await banco.from('assinaturas').select('*')
    .order('ativa', { ascending: false }).order('criado_em');
  area.textContent = '';
  if (error) {
    area.append(elemento('p', 'login-erro', mensagemErro(error, 'Não foi possível carregar. Tente de novo.')));
    return;
  }
  if (data.length === 0) {
    const vazio = elemento('div', 'vazio');
    vazio.append(elemento('strong', '', 'Nenhuma assinatura ainda'),
      elemento('p', '', 'Crie uma em "+ Nova", escolhendo Repetir: Assinatura.'));
    area.append(vazio);
    return;
  }
  let jaMostrouTitulo = false;
  for (const a of data) {
    if (!a.ativa && !jaMostrouTitulo) {
      area.append(elemento('p', 'dia', 'Desativadas'));
      jaMostrouTitulo = true;
    }
    area.append(a.ativa ? itemDaAssinatura(a) : linhaDesativada(a));
  }
}

function itemDaAssinatura(a) {
  const conta = contasPorId[a.conta_id];
  // Desativada não abre nada: vira um <div> apagado em vez de botão.
  const item = elemento(a.ativa ? 'button' : 'div', a.ativa ? 'item' : 'item apagada');
  if (a.ativa) item.type = 'button';
  const sigla = siglaDaCategoria(a.categoria); // ícone da categoria, ou as iniciais
  if (conta) sigla.append(seloDaConta(conta));
  const info = elemento('span', 'info');
  const topo = elemento('span', 'topo');
  topo.append(elemento('span', 'nome', a.titulo), elemento('span', 'valor', `− ${formatarReais(a.valor)}`));
  const nomeConta = conta ? conta.descricao : '?';
  info.append(topo, elemento('span', 'det', `${nomeConta} · ${a.ativa ? diaDaCobranca(a.inicio) : 'desativada'}`));
  item.append(sigla, info);
  if (a.ativa) item.addEventListener('click', () => abrirEdicao(a));
  return item;
}

// Desativada: a linha apagada e, embaixo, "Segure para excluir" (some da lista; as cobranças já lançadas ficam em Transações).
function linhaDesativada(a) {
  const caixa = elemento('div', 'linha-desativada');
  const botao = elemento('button');
  botao.type = 'button';
  caixa.append(itemDaAssinatura(a), botao);
  ligarSegurar(botao, () => excluir(a), {
    rotulo: 'Segure para excluir', mensagem: () => `Excluir "${a.titulo}"? As cobranças já lançadas continuam em Transações.`,
  });
  return caixa;
}

async function excluir(a) {
  limparErros(dialogoLista);
  const { error } = await banco.from('assinaturas').delete().eq('id', a.id);
  if (error) return mostrarErroGeral(dialogoLista, mensagemErro(error, 'Não foi possível excluir. Tente de novo.'));
  carregarLista();
  avisarMudanca();
}

function abrirEdicao(a) {
  emEdicao = a;
  const form = dialogoEdicao.querySelector('form');
  form.reset();
  limparErros(dialogoEdicao);
  dialogoEdicao.querySelector('h3').textContent = a.titulo;
  dialogoEdicao.querySelector('.aviso').textContent =
    'As mudanças valem para as próximas cobranças. As já lançadas continuam como estão.';
  form.conta_id.replaceChildren(...Object.values(contasPorId).map((c) => new Option(c.descricao, c.id)));
  form.conta_id.value = a.conta_id;
  form.dia.value = Number(deDataHora(a.inicio).data.slice(8));
  form.titulo.value = a.titulo;
  form.valor.value = centavosParaCampo(a.valor);
  form.categoria.value = a.categoria;
  dialogoEdicao.showModal();
}

function criarDialogos() {
  // HTML fixo (nada vindo do banco): pode usar innerHTML.
  dialogoLista = document.createElement('dialog');
  dialogoLista.className = 'folha';
  dialogoLista.setAttribute('aria-labelledby', 'titulo-assinaturas');
  dialogoLista.innerHTML = `
    <form method="dialog">
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-assinaturas">Assinaturas</h3>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <div class="lista-assinaturas" aria-live="polite"></div>
      <div class="acoes"><button type="button" class="botao-secundario cancelar">Fechar</button></div>
    </form>`;

  dialogoEdicao = document.createElement('dialog');
  dialogoEdicao.className = 'folha';
  dialogoEdicao.setAttribute('aria-labelledby', 'titulo-editar-assinatura');
  dialogoEdicao.innerHTML = `
    <form novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-editar-assinatura">Assinatura</h3>
      <p class="aviso"></p>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      ${campo('titulo', 'Título', 'maxlength="60"', 'assinatura')}
      ${campo('valor', 'Valor', 'inputmode="decimal" placeholder="0,00" autocomplete="off"', 'assinatura')}
      <div class="linha2">
        <div class="campo"><label for="campo-conta_id-assinatura">Conta ou cartão</label>
          <select id="campo-conta_id-assinatura" name="conta_id"></select></div>
        ${campo('dia', 'Dia da cobrança', 'inputmode="numeric" maxlength="2" autocomplete="off"', 'assinatura')}
      </div>
      ${campo('categoria', 'Categoria', 'maxlength="30" list="categorias-sugeridas" autocomplete="off"', 'assinatura')}
      <div class="acoes">
        <button type="button" class="botao-secundario cancelar">Cancelar</button>
        <button type="submit" class="botao-principal salvar">Salvar</button>
      </div>
      <button type="button" class="excluir">Desativar</button>
      <p class="dica-segurar">Segure por 1 segundo. As próximas cobranças não serão lançadas. Isso não pode ser desfeito.</p>
    </form>`;
  document.body.append(dialogoLista, dialogoEdicao);

  ligarFechamento(dialogoLista);
  ligarFechamento(dialogoEdicao);
  dialogoEdicao.querySelector('form').addEventListener('submit', salvar);
  // Desativar é sem volta: só acontece se o botão for SEGURADO por ~1 segundo (segurar.js).
  ligarSegurar(dialogoEdicao.querySelector('.excluir'), desativar, { rotulo: 'Segure para desativar', mensagem: perguntaDeDesativar });
}

async function salvar(evento) {
  evento.preventDefault();
  const botao = dialogoEdicao.querySelector('.salvar');
  if (botao.disabled) return;
  limparErros(dialogoEdicao);
  const form = dialogoEdicao.querySelector('form');
  // Reaproveita as regras da transação para título, valor, categoria e conta; data e hora
  // não mudam aqui, então vão valores fixos só para passar na conferência.
  const { erros, registro } = validarTransacao({
    tipo: 'saida', titulo: form.titulo.value, valor: form.valor.value, categoria: form.categoria.value,
    data: '2000-01-01', hora: '00:00', conta_id: form.conta_id.value,
  });
  // O dia só é conferido (e gravado) se mudou: uma assinatura antiga no dia 30 continua podendo ser salva sem mexer nele.
  const diaAntigo = Number(deDataHora(emEdicao.inicio).data.slice(8));
  const lido = lerDiaDaCobranca(form.dia.value);
  const mudouDia = String(form.dia.value).trim() !== String(diaAntigo);
  if (mudouDia && lido.erro) erros.dia = lido.erro;
  if (!registro || (mudouDia && lido.erro)) return mostrarErrosDosCampos(dialogoEdicao, erros);

  const mudancas = { titulo: registro.titulo, valor: registro.valor, categoria: registro.categoria, conta_id: registro.conta_id };
  if (mudouDia) mudancas.inicio = novoInicio(emEdicao.inicio, lido.dia);
  botao.textContent = 'Salvando…';
  const { error } = await enquantoSalva(dialogoEdicao, async () => {
    const resposta = await banco.from('assinaturas').update(mudancas).eq('id', emEdicao.id);
    // Se o novo dia já passou neste mês, a cobrança deste mês é lançada agora.
    if (!resposta.error && mudouDia) await cobrarAssinaturas();
    return resposta;
  });
  botao.textContent = 'Salvar';
  if (error) return mostrarErroGeral(dialogoEdicao, mensagemErro(error, 'Não foi possível salvar. Tente de novo.'));
  dialogoEdicao.close();
  carregarLista();
  avisarMudanca();
}

// A pergunta de confirmação (só aparece para quem usa leitor de tela, que não "segura" o botão).
const perguntaDeDesativar = () => `Desativar "${emEdicao.titulo}"? As próximas cobranças não serão lançadas. Isso não pode ser desfeito.`;

async function desativar() {
  const { error } = await enquantoEspera(dialogoEdicao, async () => {
    await cobrarAssinaturas(); // antes de parar, lança o que já venceu
    return banco.from('assinaturas').update({ ativa: false }).eq('id', emEdicao.id);
  });
  if (error) return mostrarErroGeral(dialogoEdicao, mensagemErro(error, 'Não foi possível desativar. Tente de novo.'));
  dialogoEdicao.close();
  carregarLista();
  avisarMudanca();
}
