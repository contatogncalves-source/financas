// contas.js — a tela "Contas e cartões": lista, formulário, salvar, editar e excluir.
//
// Por quê assim: a tela lê a tabela "contas" do Supabase e desenha a lista. O formulário
// usa um <dialog> (janela do próprio navegador): ele já prende o foco dentro dele, fecha
// com a tecla Esc e escurece o fundo, sem precisarmos programar isso.
// No celular o CSS faz o dialog subir de baixo ("folha"); no computador ele fica no centro.
//
// Regra de segurança: tudo o que vem do banco entra na página com textContent (texto puro),
// nunca com innerHTML, para nenhum texto digitado virar código na página.

import { banco } from './supabase.js';
import { situacoesDasFaturas } from './faturas-regras.js';
import { agora } from './datas.js';
import { abrirFatura } from './faturas.js';
import { formatarReais } from './dinheiro.js';
import { validarConta, BANDEIRAS } from './contas-regras.js';
import {
  elemento, campo, centavosParaCampo, mensagemErro, mostrarErroGeral,
  mostrarErrosDosCampos, limparErros, enquantoEspera, ligarFechamento,
} from './formulario.js';

const BANCOS_SUGERIDOS = ['Nubank', 'Itaú', 'Bradesco', 'Banco do Brasil', 'Caixa', 'Santander',
  'Inter', 'C6 Bank', 'BTG Pactual', 'Mercado Pago', 'PicPay', 'XP'];

let areaLista;   // onde a lista é desenhada
let dialogo;     // o <dialog> do formulário (criado uma vez só)
let emEdicao;    // a conta sendo editada, ou null quando é "Novo"

// Ponto de entrada: o app.js chama isto quando a tela é "contas".
export async function desenharContas(tela) {
  tela.innerHTML = `
    <div class="topo-area">
      <h1 class="titulo-grande">Contas e cartões</h1>
      <button type="button" class="botao-principal botao-novo">+ Novo</button>
    </div>
    <div class="lista-contas" aria-live="polite"></div>`;
  areaLista = tela.querySelector('.lista-contas');
  tela.querySelector('.botao-novo').addEventListener('click', () => abrirFormulario(null));
  await carregar();
}

// --- Lista ---

async function carregar() {
  areaLista.textContent = 'Carregando…';
  // select('*') = todas as colunas; order = mais antigas primeiro. O RLS garante que só vêm as suas.
  // Junto com as contas, as faturas de todos os cartões (para a faixa "Fatura aberta").
  const [respContas, respFaturas] = await Promise.all([
    banco.from('contas').select('*').order('criado_em'),
    banco.from('faturas').select('*'),
  ]);
  const error = respContas.error || respFaturas.error;
  if (error) {
    areaLista.textContent = '';
    const aviso = elemento('p', 'login-erro', mensagemErro(error, 'Não foi possível carregar. Tente de novo.'));
    const botao = elemento('button', 'botao-secundario', 'Tentar de novo');
    botao.type = 'button';
    botao.addEventListener('click', carregar);
    areaLista.append(aviso, botao);
    return;
  }
  desenharLista(respContas.data, respFaturas.data);
}

function desenharLista(contas, faturas) {
  areaLista.textContent = '';
  if (contas.length === 0) {
    const vazio = elemento('div', 'vazio');
    vazio.append(
      elemento('strong', '', 'Nada cadastrado ainda'),
      elemento('p', '', 'Cadastre sua conta corrente e seus cartões para começar.'),
    );
    const botao = elemento('button', 'botao-secundario', 'Cadastrar o primeiro');
    botao.type = 'button';
    botao.addEventListener('click', () => abrirFormulario(null));
    vazio.append(botao);
    areaLista.append(vazio);
    return;
  }

  // filter = fica só com os itens que passam no teste (como uma list comprehension com if no Python)
  const correntes = contas.filter((c) => c.tipo === 'corrente');
  const cartoes = contas.filter((c) => c.tipo === 'credito');

  if (correntes.length) {
    areaLista.append(elemento('h2', 'secao', 'Contas'));
    for (const c of correntes) {
      areaLista.append(itemDaLista(c, formatarReais(c.saldo_inicial), '', [`${c.banco} · saldo inicial`]));
    }
  }
  if (cartoes.length) {
    areaLista.append(elemento('h2', 'secao', 'Cartões'));
    for (const c of cartoes) {
      const item = itemDaLista(c, formatarReais(c.limite), 'limite', [
        `${c.bandeira} · •••• ${c.ultimos_digitos}`,
        `fecha dia ${c.dia_fechamento} · vence dia ${c.dia_vencimento}`,
      ]);
      item.classList.add('com-faixa');
      areaLista.append(item, faixaDaFatura(c, faturas.filter((f) => f.cartao_id === c.id), correntes));
    }
  }
}

// Faixa logo abaixo do cartão: "Fatura aberta R$ X · vence dd/mm" e "Fatura ›". Sem fatura
// aberta, mostra "Ver faturas" (para chegar às faturas antigas). Tocar abre a fatura.
function faixaDaFatura(cartao, faturasDoCartao, correntes) {
  const aberta = situacoesDasFaturas(faturasDoCartao, agora().data).find((f) => f.situacao === 'aberta');
  const faixa = elemento('button', 'faixa-fatura');
  faixa.type = 'button';
  const texto = elemento('span');
  if (aberta) {
    const vence = `${aberta.vencimento.slice(8)}/${aberta.vencimento.slice(5, 7)}`;
    texto.append('Fatura aberta ', elemento('strong', '', formatarReais(aberta.total)), ` · vence ${vence}`);
  } else {
    texto.textContent = faturasDoCartao.length ? 'Nenhuma fatura aberta' : 'Sem compras ainda';
  }
  faixa.append(texto, elemento('span', '', aberta ? 'Fatura ›' : 'Ver faturas ›'));
  faixa.setAttribute('aria-label', `Fatura de ${cartao.descricao}`);
  faixa.addEventListener('click', () => abrirFatura(cartao, correntes, carregar));
  return faixa;
}

// Um item da lista é um <button>: dá para tocar, usar com teclado e o leitor de tela anuncia.
function itemDaLista(conta, valor, rotuloValor, detalhes) {
  const item = elemento('button', 'item');
  item.type = 'button';
  item.append(elemento('span', 'sigla', iniciais(conta.banco)));

  const info = elemento('span', 'info');
  const topo = elemento('span', 'topo');
  topo.append(elemento('span', 'nome', conta.descricao));
  const spanValor = elemento('span', 'valor', valor);
  if (rotuloValor) spanValor.append(elemento('small', '', rotuloValor));
  topo.append(spanValor);
  info.append(topo);
  for (const linha of detalhes) info.append(elemento('span', 'det', linha));
  item.append(info);

  item.addEventListener('click', () => abrirFormulario(conta));
  return item;
}

// "Banco do Brasil" → "BB", "Nubank" → "NU"
function iniciais(nome) {
  const palavras = nome.split(/\s+/).filter((p) => p.length > 2 || /^[A-Z0-9]/.test(p));
  const sigla = palavras.length > 1 ? palavras[0][0] + palavras[1][0] : nome.slice(0, 2);
  return sigla.toUpperCase();
}

// --- Formulário ---

function abrirFormulario(conta) {
  if (!dialogo) criarDialogo();
  emEdicao = conta;
  const form = dialogo.querySelector('form');
  form.reset();
  limparErros(dialogo);
  dialogo.querySelector('h3').textContent = conta ? 'Editar' : 'Novo';
  dialogo.querySelector('.excluir').hidden = !conta;
  // O tipo (conta ou cartão) não muda depois de criado: as transações dependem dele.
  dialogo.querySelector('.segmento').hidden = Boolean(conta);

  if (conta) {
    // Preenche cada campo com o valor do banco, convertendo centavos de volta para texto.
    for (const campo of form.elements) {
      if (!campo.name || !(campo.name in conta) || conta[campo.name] === null) continue;
      const valor = conta[campo.name];
      campo.value = ['saldo_inicial', 'limite'].includes(campo.name) ? centavosParaCampo(valor) : valor;
    }
  }
  escolherTipo(conta ? conta.tipo : 'corrente');
  dialogo.showModal(); // abre como janela "modal": o resto da página fica inativo
}

// Mostra só os campos do tipo escolhido (conta corrente ou cartão).
function escolherTipo(tipo) {
  dialogo.querySelector('form').tipo.value = tipo;
  for (const botao of dialogo.querySelectorAll('.segmento button')) {
    botao.setAttribute('aria-pressed', String(botao.dataset.tipo === tipo));
  }
  for (const grupo of dialogo.querySelectorAll('[data-so]')) grupo.hidden = grupo.dataset.so !== tipo;
}

function criarDialogo() {
  dialogo = document.createElement('dialog');
  dialogo.className = 'folha';
  dialogo.setAttribute('aria-labelledby', 'titulo-form-conta');
  // Este HTML é fixo (não tem nada vindo do banco), por isso pode usar innerHTML.
  dialogo.innerHTML = `
    <form novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-form-conta">Novo</h3>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <input type="hidden" name="tipo">
      <div class="segmento" role="group" aria-label="Tipo">
        <button type="button" data-tipo="corrente">Conta corrente</button>
        <button type="button" data-tipo="credito">Cartão de crédito</button>
      </div>

      ${campo('descricao', 'Descrição', 'maxlength="40"')}
      <div data-so="corrente">
        ${campo('banco', 'Banco', 'maxlength="40" list="bancos-sugeridos" autocomplete="off"', 'corrente')}
        ${campo('saldo_inicial', 'Saldo inicial', 'inputmode="decimal" placeholder="0,00"')}
      </div>
      <div data-so="credito">
        <div class="linha2">
          ${campo('banco', 'Banco', 'maxlength="40" list="bancos-sugeridos" autocomplete="off"', 'credito')}
          <div><label for="campo-bandeira">Bandeira</label>
            <select id="campo-bandeira" name="bandeira">
              <option value="">Escolha</option>
              ${BANDEIRAS.map((b) => `<option>${b}</option>`).join('')}
            </select></div>
        </div>
        <div class="linha2">
          ${campo('limite', 'Limite', 'inputmode="decimal" placeholder="0,00"')}
          ${campo('ultimos_digitos', '4 últimos dígitos', 'inputmode="numeric" maxlength="4" autocomplete="off"')}
        </div>
        ${campo('titular', 'Nome do titular', 'maxlength="40" autocomplete="off"')}
        <div class="linha2">
          ${campo('validade', 'Validade', 'inputmode="numeric" maxlength="5" placeholder="MM/AA" autocomplete="off"')}
          ${campo('dia_fechamento', 'Fecha dia', 'inputmode="numeric" maxlength="2"')}
          ${campo('dia_vencimento', 'Vence dia', 'inputmode="numeric" maxlength="2"')}
        </div>
      </div>

      <div class="acoes">
        <button type="button" class="botao-secundario cancelar">Cancelar</button>
        <button type="submit" class="botao-principal salvar">Salvar</button>
      </div>
      <button type="button" class="excluir">Excluir</button>
    </form>
    <datalist id="bancos-sugeridos">${BANCOS_SUGERIDOS.map((b) => `<option value="${b}">`).join('')}</datalist>`;
  document.body.append(dialogo);

  const form = dialogo.querySelector('form');
  for (const botao of dialogo.querySelectorAll('.segmento button')) {
    botao.addEventListener('click', () => escolherTipo(botao.dataset.tipo));
  }
  ligarFechamento(dialogo);
  form.addEventListener('submit', salvar);
  // Validade: põe a "/" sozinha depois do mês, porque o teclado numérico do celular não tem barra.
  // "input" dispara a cada tecla. Ao apagar (deleteContentBackward) não mexemos, para a barra sair.
  form.validade.addEventListener('input', (evento) => {
    if (evento.inputType === 'deleteContentBackward') return;
    const digitos = form.validade.value.replace(/\D/g, '').slice(0, 4); // \D = tudo que não é dígito
    form.validade.value = digitos.length > 2 ? `${digitos.slice(0, 2)}/${digitos.slice(2)}` : digitos;
  });
  dialogo.querySelector('.excluir').addEventListener('click', excluir);
}


// Lê os valores do formulário, só dos campos visíveis (o "banco" existe nos dois grupos).
function lerFormulario() {
  const form = dialogo.querySelector('form');
  const dados = { tipo: form.tipo.value };
  for (const entrada of form.querySelectorAll('input[name], select[name]')) {
    if (entrada.name === 'tipo' || entrada.closest('[hidden]')) continue;
    dados[entrada.name] = entrada.value;
  }
  return dados;
}

async function salvar(evento) {
  evento.preventDefault();
  const botao = dialogo.querySelector('.salvar');
  if (botao.disabled) return; // já está salvando (toque duplo)

  limparErros(dialogo);
  const { erros, registro } = validarConta(lerFormulario());
  if (!registro) return mostrarErrosDosCampos(dialogo, erros);

  botao.textContent = 'Salvando…';
  const { error } = await enquantoEspera(dialogo, () => {
    const tabela = banco.from('contas');
    return emEdicao
      ? tabela.update(registro).eq('id', emEdicao.id) // eq = "onde id é igual a"
      : tabela.insert(registro);
  });
  botao.textContent = 'Salvar';

  if (error) return mostrarErroGeral(dialogo, mensagemErro(error, 'Não foi possível salvar. Tente de novo.'));
  dialogo.close();
  await carregar();
}

async function excluir() {
  // Conta com transações não pode ser apagada (decisão do Gustavo). Antes de perguntar, contamos:
  // count 'exact' + head true = o banco devolve só a QUANTIDADE, sem as linhas.
  const contagem = await enquantoEspera(dialogo, () =>
    banco.from('transacoes').select('id', { count: 'exact', head: true }).eq('conta_id', emEdicao.id));
  if (contagem.error) {
    return mostrarErroGeral(dialogo, mensagemErro(contagem.error, 'Não foi possível excluir. Tente de novo.'));
  }
  if (contagem.count > 0) {
    const quantas = contagem.count === 1 ? '1 transação' : `${contagem.count} transações`;
    return mostrarErroGeral(dialogo, `Esta conta tem ${quantas}. Exclua ou mova as transações antes.`);
  }

  // confirm() = caixa "OK / Cancelar" do próprio navegador; devolve true se a pessoa confirmar.
  if (!confirm(`Excluir "${emEdicao.descricao}"? Isso não pode ser desfeito.`)) return;
  const { error } = await enquantoEspera(dialogo, () => banco.from('contas').delete().eq('id', emEdicao.id));
  // 23503 = o banco recusou porque algo ainda aponta para a conta: uma transação lançada entre a
  // contagem e o "OK", uma assinatura ou um pagamento de fatura.
  if (error?.code === '23503') {
    return mostrarErroGeral(dialogo, 'Esta conta tem transações, assinaturas ou pagamentos ligados a ela. Exclua-os antes.');
  }
  if (error) return mostrarErroGeral(dialogo, mensagemErro(error, 'Não foi possível excluir. Tente de novo.'));
  dialogo.close();
  await carregar();
}
