// faturas.js — a fatura de um cartão: navegar entre faturas, ver itens e pagamentos, pagar.
//
// Por quê assim: as contas da fatura (total, pago, fechamento, vencimento) vêm prontas da visão
// "faturas" do banco (sql/03_faturas.sql). Aqui só escolhemos qual mostrar e desenhamos.
// Os itens vêm da visão "lancamentos" (uma linha por parcela) filtrada pela fatura.
// Pagar a fatura grava em "pagamentos_fatura": tira do saldo da conta, mas não conta como "saiu".
// Etapa 9: o pagamento pode ficar SEM conta ("Já paga antes do app": abate a fatura sem mexer em saldo),
// e pagar a mais grava o excedente na fatura seguinte (dividirPagamento, em faturas-regras.js).

import { banco } from './supabase.js';
import { formatarReais, lerReais } from './dinheiro.js';
import { validarTransacao } from './transacoes-regras.js';
import { situacoesDasFaturas, faturaParaMostrar, dividirPagamento, pagamentoUrgente, previstasDaFatura } from './faturas-regras.js';
import { deDataHora, agora, FUSO_FIXO } from './datas.js';
import { cobrarAssinaturas } from './assinaturas.js';
import { ligarSegurar } from './segurar.js';
import { ligarTrilho } from './trilho.js';
import {
  elemento, campo, centavosParaCampo, mensagemErro, mostrarErroGeral, mostrarErrosDosCampos,
  limparErros, enquantoEspera, ligarFechamento,
} from './formulario.js';
import { esqueleto } from './esqueleto.js';
import { siglaDaCategoria } from './categorias.js';

export const NOMES_SITUACAO = { paga: 'Paga', aberta: 'Aberta', futura: 'Futura', fechada: 'Fechada', vencida: 'Vencida' };

// (mostra o que FALTA pagar: uma fatura com pagamento parcial não mostra o total cheio)
// Faixa logo abaixo do cartão: "Fatura aberta R$ X · vence dd/mm" e "Fatura ›". Sem fatura
// aberta, mostra "Ver faturas" (para chegar às faturas antigas). Tocar abre a fatura.
// Usada em Contas e no Início; aoMudar redesenha a tela de quem chamou depois de um pagamento.
export function faixaDaFatura(cartao, faturasDoCartao, correntes, aoMudar) {
  const aberta = situacoesDasFaturas(faturasDoCartao, agora().data).find((f) => f.situacao === 'aberta');
  const faixa = elemento('button', 'faixa-fatura');
  faixa.type = 'button';
  const texto = elemento('span');
  if (aberta) {
    const vence = `${aberta.vencimento.slice(8)}/${aberta.vencimento.slice(5, 7)}`;
    texto.append('Fatura aberta ', elemento('strong', '', formatarReais(aberta.restante)), ` · vence ${vence}`);
  } else {
    texto.textContent = faturasDoCartao.length ? 'Nenhuma fatura aberta' : 'Sem compras ainda';
  }
  faixa.append(texto, elemento('span', '', aberta ? 'Fatura ›' : 'Ver faturas ›'));
  faixa.setAttribute('aria-label', `Fatura de ${cartao.descricao}`);
  faixa.addEventListener('click', () => abrirFatura(cartao, correntes, aoMudar));
  return faixa;
}

let dialogoFatura, dialogoPagamento, dialogoExcluirPagamento, trilhoPagar;
let pagamentoAExcluir = null; // o pagamento que a janela de exclusão está mostrando
let cartao, correntes, avisarMudanca;
let lista = [];   // faturas do cartão, com situação (saída de situacoesDasFaturas)
let indice = -1;  // qual fatura da lista está na tela
let pedidoAtual = 0; // respostas atrasadas de uma fatura anterior são ignoradas
let faturaPedida = ''; // fatura em que a tela abre ('AAAA-MM-01'); vazio = a atual do cartão

// cartao: { id, descricao, banco }; contasCorrentes: [{ id, descricao }]; aoMudar: depois de pagar.
// fatura (opcional): abre nesta fatura, se ela existir (Transações "Por fatura" passa o mês que está na tela).
export async function abrirFatura(cartaoEscolhido, contasCorrentes, aoMudar, fatura = '') {
  cartao = cartaoEscolhido;
  correntes = contasCorrentes;
  avisarMudanca = aoMudar;
  faturaPedida = fatura;
  if (!dialogoFatura) criarDialogos();
  dialogoFatura.querySelector('h3').textContent = cartao.descricao;
  limparErros(dialogoFatura);
  indice = -1;
  // Enquanto carrega, não há fatura na tela: o "Pagar fatura" do cartão anterior não pode ficar tocável.
  dialogoFatura.querySelector('.pagar').hidden = true;
  dialogoFatura.showModal();
  await cobrarAssinaturas(); // cobranças de assinatura no cartão entram na fatura
  await carregar();
}

// --- Datas curtas ---
// '2026-12-05' → '05/12'
const diaMes = (data) => `${data.slice(8)}/${data.slice(5, 7)}`;
const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric', timeZone: FUSO_FIXO });
// '2026-12-01' → 'dez 2026'
const nomeDaFatura = (fatura) => formatoMes.format(new Date(`${fatura}T12:00:00-03:00`))
  .replace('.', '').replace(' de ', ' ');
const formatoDia = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: FUSO_FIXO });
// instante → '29 nov'
const diaCurto = (iso) => formatoDia.format(new Date(iso)).replace('.', '').replace(' de ', ' ');

// --- Carregar e desenhar ---

async function carregar() {
  const pedido = ++pedidoAtual;
  const area = dialogoFatura.querySelector('.conteudo-fatura');
  area.replaceChildren(esqueleto(3));
  const { data, error } = await banco.from('faturas').select('*').eq('cartao_id', cartao.id);
  if (pedido !== pedidoAtual) return;
  if (error) return mostrarFalha(area, error);

  // Fica na mesma fatura depois de pagar ou excluir (se ela ainda existir). Na 1ª vez, abre na pedida (se houver).
  const atual = lista[indice]?.fatura ?? faturaPedida;
  faturaPedida = '';
  lista = situacoesDasFaturas(data, agora().data);
  const mesma = lista.findIndex((f) => f.fatura === atual);
  indice = mesma !== -1 ? mesma : faturaParaMostrar(lista);
  await desenhar(pedido);
}

async function desenhar(pedido) {
  const area = dialogoFatura.querySelector('.conteudo-fatura');
  const botaoPagar = dialogoFatura.querySelector('.pagar');
  if (indice === -1) {
    botaoPagar.hidden = true;
    area.textContent = '';
    const vazio = elemento('div', 'vazio');
    vazio.append(elemento('strong', '', 'Nenhuma compra neste cartão ainda.'),
      elemento('p', '', 'As compras lançadas neste cartão aparecem aqui, separadas por fatura.'));
    area.append(vazio);
    return;
  }
  const f = lista[indice];
  const [itens, pagamentos, assinaturas] = await Promise.all([
    banco.from('lancamentos').select('*').eq('conta_id', cartao.id).eq('fatura', f.fatura).order('data_hora'),
    banco.from('pagamentos_fatura').select('*').eq('cartao_id', cartao.id).eq('fatura', f.fatura).order('data_hora'),
    banco.from('assinaturas').select('*').eq('conta_id', cartao.id).eq('ativa', true),
  ]);
  if (pedido !== pedidoAtual) return;
  const erro = itens.error || pagamentos.error;
  if (erro) return mostrarFalha(area, erro);

  area.textContent = '';
  area.append(navegacao(f), resumo(f));
  for (const t of itens.data) area.append(itemDaFatura(t));
  // Assinaturas que ainda vão cobrar nesta fatura: só aviso (fora do total); se a leitura falhar, simplesmente não aparecem.
  const previstas = assinaturas.error ? [] : previstasDaFatura(assinaturas.data, f.fatura, cartao.dia_fechamento, new Date().toISOString());
  if (previstas.length) {
    area.append(elemento('p', 'dia', 'Previstas (ainda não cobradas, fora do total)'));
    for (const p of previstas) area.append(itemPrevisto(p));
  }
  area.append(elemento('p', 'dia', 'Pagamentos'));
  if (pagamentos.data.length === 0) area.append(elemento('p', 'ajuda', 'Nenhum pagamento nesta fatura.'));
  for (const p of pagamentos.data) area.append(itemDoPagamento(p));
  botaoPagar.hidden = f.restante <= 0; // fatura paga (ou com crédito) não pede pagamento
  botaoPagar.classList.toggle('pulsando', pagamentoUrgente(f, agora().data)); // vencendo logo: o botão pulsa
}

// "‹ dez 2026 Aberta ›" — as setas andam pela lista de faturas do cartão.
function navegacao(f) {
  const nav = elemento('div', 'navega');
  const anterior = elemento('button', '', '‹');
  const proxima = elemento('button', '', '›');
  anterior.type = proxima.type = 'button';
  anterior.setAttribute('aria-label', 'Fatura anterior');
  proxima.setAttribute('aria-label', 'Próxima fatura');
  anterior.disabled = indice === 0;
  proxima.disabled = indice === lista.length - 1;
  anterior.addEventListener('click', () => { indice -= 1; desenhar(++pedidoAtual); });
  proxima.addEventListener('click', () => { indice += 1; desenhar(++pedidoAtual); });
  const mes = elemento('div', 'mes', nomeDaFatura(f.fatura));
  mes.append(elemento('span', 'etiqueta', NOMES_SITUACAO[f.situacao]));
  // aria-live: o leitor de tela anuncia o mês novo ao tocar nas setas
  mes.setAttribute('aria-live', 'polite');
  nav.append(anterior, mes, proxima);
  return nav;
}

function resumo(f) {
  const hoje = agora().data;
  const caixa = elemento('div', 'resumo');
  caixa.append(elemento('div', 'total', formatarReais(f.total)));
  const datas = elemento('div', 'linha');
  datas.append(elemento('span', '',
    `${f.fechamento < hoje ? 'Fechou' : 'Fecha'} ${diaMes(f.fechamento)} · ${f.vencimento < hoje ? 'Venceu' : 'Vence'} ${diaMes(f.vencimento)}`));
  const pago = elemento('div', 'linha');
  pago.append(elemento('span', '', `Pago ${formatarReais(f.pago)}`));
  if (f.restante > 0) pago.append(elemento('span', 'falta', `Falta ${formatarReais(f.restante)}`));
  else if (f.restante < 0) pago.append(elemento('span', 'falta', `Crédito ${formatarReais(-f.restante)}`));
  caixa.append(datas, pago);
  return caixa;
}

// Item da fatura (só leitura): para editar, o Gustavo usa a tela Transações.
function itemDaFatura(t) {
  const item = elemento('div', 'item');
  item.append(siglaDaCategoria(t.categoria));
  const info = elemento('span', 'info');
  const topo = elemento('span', 'topo');
  const nome = elemento('span', 'nome', t.titulo);
  if (t.parcelas > 1) nome.append(elemento('span', 'etiqueta', `${t.parcela}/${t.parcelas}`));
  if (t.assinatura_id) nome.append(elemento('span', 'etiqueta', 'Assinatura'));
  const entrada = t.tipo === 'entrada';
  topo.append(nome, elemento('span', entrada ? 'valor entrada' : 'valor', `${entrada ? '+' : '−'} ${formatarReais(t.valor)}`));
  info.append(topo, elemento('span', 'det', `${t.categoria} · ${diaCurto(t.data_hora)}`));
  item.append(info);
  return item;
}

// Assinatura prevista: contorno tracejado (como as "Futuras" de Transações) e etiqueta "Prevista".
function itemPrevisto({ assinatura: a, data_hora: quando }) {
  const item = elemento('div', 'item futura');
  item.append(siglaDaCategoria(a.categoria));
  const info = elemento('span', 'info');
  const topo = elemento('span', 'topo');
  const nome = elemento('span', 'nome', a.titulo);
  nome.append(elemento('span', 'etiqueta', 'Prevista'));
  topo.append(nome, elemento('span', 'valor', `− ${formatarReais(a.valor)}`));
  info.append(topo, elemento('span', 'det', `${a.categoria} · ${diaCurto(quando)}`));
  item.append(info);
  return item;
}

// Pagamento: tocar pergunta se quer excluir (para desfazer um pagamento lançado errado).
function itemDoPagamento(p) {
  const item = elemento('button', 'item');
  item.type = 'button';
  const conta = correntes.find((c) => c.id === p.conta_id);
  item.append(elemento('span', 'sigla', 'PG'));
  const info = elemento('span', 'info');
  const topo = elemento('span', 'topo');
  topo.append(elemento('span', 'nome', 'Pagamento'), elemento('span', 'valor', formatarReais(p.valor)));
  info.append(topo, elemento('span', 'det', `${conta ? conta.descricao : p.conta_id ? '?' : 'Já paga antes do app'} · ${diaCurto(p.data_hora)} · ${deDataHora(p.data_hora).hora}`));
  item.append(info);
  item.addEventListener('click', () => abrirExclusaoDePagamento(p));
  return item;
}

function mostrarFalha(area, error) {
  area.textContent = '';
  const botao = elemento('button', 'botao-secundario', 'Tentar de novo');
  botao.type = 'button';
  botao.addEventListener('click', carregar);
  area.append(elemento('p', 'login-erro', mensagemErro(error, 'Não foi possível carregar. Tente de novo.')), botao);
}

// --- Diálogos ---

function criarDialogos() {
  // HTML fixo (nada vindo do banco): pode usar innerHTML.
  dialogoFatura = document.createElement('dialog');
  dialogoFatura.className = 'folha';
  dialogoFatura.setAttribute('aria-labelledby', 'titulo-fatura');
  dialogoFatura.innerHTML = `
    <form method="dialog">
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-fatura">Fatura</h3>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <div class="conteudo-fatura"></div>
      <div class="acoes">
        <button type="button" class="botao-secundario cancelar">Fechar</button>
        <button type="button" class="botao-principal pagar"><span class="troca-icone" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18"/></svg><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>Pagar fatura</button>
      </div>
    </form>`;

  dialogoPagamento = document.createElement('dialog');
  dialogoPagamento.className = 'folha';
  dialogoPagamento.setAttribute('aria-labelledby', 'titulo-pagamento');
  dialogoPagamento.innerHTML = `
    <form novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-pagamento">Pagar fatura</h3>
      <p class="aviso"></p>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <div class="campo"><label for="campo-conta_id-pagamento">Pagar com a conta</label>
        <select id="campo-conta_id-pagamento" name="conta_id"></select></div>
      <p class="ajuda">"Já paga antes do app" registra o pagamento sem mexer no saldo de nenhuma conta.</p>
      ${campo('valor', 'Valor', 'inputmode="decimal" placeholder="0,00" autocomplete="off"', 'pagamento')}
      <p class="ajuda ajuda-excedente" hidden></p>
      <div class="linha2">
        ${campo('data', 'Data', 'type="date"', 'pagamento')}
        ${campo('hora', 'Hora', 'type="time"', 'pagamento')}
      </div>
      <div class="acoes">
        <button type="button" class="botao-secundario cancelar">Cancelar</button>
        <div class="trilho"></div>
        <button type="submit" class="salvar so-leitor-de-tela" tabindex="-1" aria-hidden="true">Salvar</button>
      </div>
    </form>`;
  // Janela de excluir um pagamento: só acontece se o botão for SEGURADO por ~1 segundo (segurar.js).
  dialogoExcluirPagamento = document.createElement('dialog');
  dialogoExcluirPagamento.className = 'folha';
  dialogoExcluirPagamento.setAttribute('aria-labelledby', 'titulo-excluir-pagamento');
  dialogoExcluirPagamento.innerHTML = `
    <form method="dialog">
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-excluir-pagamento">Excluir pagamento</h3>
      <p class="aviso resumo-pagamento"></p>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <button type="button" class="excluir">Excluir</button>
      <p class="dica-segurar">Segure por 1 segundo. Isso não pode ser desfeito.</p>
      <div class="acoes"><button type="button" class="botao-secundario cancelar">Cancelar</button></div>
    </form>`;
  document.body.append(dialogoFatura, dialogoPagamento, dialogoExcluirPagamento);
  ligarFechamento(dialogoExcluirPagamento);
  ligarSegurar(dialogoExcluirPagamento.querySelector('.excluir'), excluirPagamento, {
    rotulo: 'Segure para excluir',
    mensagem: () => `Excluir este pagamento de ${formatarReais(pagamentoAExcluir.valor)}? Isso não pode ser desfeito.`,
  });

  ligarFechamento(dialogoFatura);
  ligarFechamento(dialogoPagamento);
  dialogoFatura.querySelector('.pagar').addEventListener('click', abrirPagamento);
  dialogoPagamento.querySelector('form').addEventListener('submit', salvarPagamento);
  dialogoPagamento.querySelector('[name="valor"]').addEventListener('input', avisarExcedente);
  // Em vez do botão "Salvar", a pessoa desliza até o fim do trilho (trilho.js). O botão Salvar de verdade
  // continua no formulário, escondido: é ele que o Enter dentro dos campos usa, e o trilho "aperta" o mesmo envio.
  const formPagamento = dialogoPagamento.querySelector('form');
  trilhoPagar = ligarTrilho(dialogoPagamento.querySelector('.trilho'), () => formPagamento.requestSubmit(), 'Deslize para pagar');
}

// Pagou mais do que falta? Avisa quanto vai abater a fatura seguinte (a tela grava as duas linhas).
function avisarExcedente() {
  const form = dialogoPagamento.querySelector('form');
  const aviso = dialogoPagamento.querySelector('.ajuda-excedente');
  const f = lista[indice];
  const valor = lerReais(form.valor.value);
  const linhas = valor > 0 ? dividirPagamento(valor, f.restante, f.fatura) : [];
  aviso.hidden = linhas.length < 2;
  if (!aviso.hidden) {
    aviso.textContent = `${formatarReais(linhas[1].valor)} a mais vão abater a fatura de ${nomeDaFatura(linhas[1].fatura)}.`;
  }
}

function abrirPagamento() {
  limparErros(dialogoFatura);
  const f = lista[indice];
  const form = dialogoPagamento.querySelector('form');
  form.reset();
  limparErros(dialogoPagamento);
  dialogoPagamento.querySelector('.aviso').textContent =
    `${cartao.descricao} · ${nomeDaFatura(f.fatura)}. O pagamento tira do saldo da conta, mas não conta como gasto do mês.`;
  // Contas correntes + "Já paga antes do app" (valor vazio): sem conta corrente, ela já vem marcada.
  form.conta_id.replaceChildren(...correntes.map((c) => new Option(c.descricao, c.id)), new Option('Já paga antes do app', ''));
  form.conta_id.value = correntes[0]?.id ?? '';
  form.valor.value = f.restante > 0 ? centavosParaCampo(f.restante) : '';
  dialogoPagamento.querySelector('.ajuda-excedente').hidden = true;
  const { data, hora } = agora();
  form.data.value = data;
  form.hora.value = hora;
  trilhoPagar.reiniciar();
  dialogoPagamento.showModal();
}

async function salvarPagamento(evento) {
  evento.preventDefault();
  const botao = dialogoPagamento.querySelector('.salvar');
  if (botao.disabled) return;
  limparErros(dialogoPagamento);
  const form = dialogoPagamento.querySelector('form');
  // Reaproveita as regras da transação para valor, data, hora e conta (título e categoria fixos).
  // Sem conta ("Já paga antes do app"): a regra pede uma conta, então vai um valor de enchimento só
  // para a conferência, e o pagamento é gravado com a conta vazia.
  const semConta = form.conta_id.value === '';
  const { erros, registro } = validarTransacao({
    tipo: 'saida', titulo: 'Pagamento', categoria: 'Fatura',
    valor: form.valor.value, data: form.data.value, hora: form.hora.value,
    conta_id: semConta ? 'sem-conta' : form.conta_id.value,
  });
  if (!registro) { trilhoPagar.reiniciar(); return mostrarErrosDosCampos(dialogoPagamento, erros); }

  const f = lista[indice];
  botao.textContent = 'Salvando…';
  // Pagou a mais? dividirPagamento devolve duas linhas (a fatura paga e a seguinte). Um insert com a lista
  // inteira é "tudo ou nada": nunca fica só uma das duas gravada.
  const linhas = dividirPagamento(registro.valor, f.restante, f.fatura).map((l) => ({
    cartao_id: cartao.id, fatura: l.fatura, conta_id: semConta ? null : registro.conta_id,
    valor: l.valor, data_hora: registro.data_hora,
  }));
  const { error } = await enquantoEspera(dialogoPagamento, () => banco.from('pagamentos_fatura').insert(linhas));
  botao.textContent = 'Salvar';
  if (error) { trilhoPagar.reiniciar(); return mostrarErroGeral(dialogoPagamento, mensagemErro(error, 'Não foi possível salvar. Tente de novo.')); }
  trilhoPagar.confirmar(); // escudo ✓ por um instante antes de fechar
  await new Promise((fim) => setTimeout(fim, 700));
  dialogoPagamento.close();
  await carregar();
  avisarMudanca();
}

// Tocar num pagamento da fatura abre esta janela, onde o botão precisa ser segurado para excluir.
function abrirExclusaoDePagamento(p) {
  pagamentoAExcluir = p;
  limparErros(dialogoExcluirPagamento);
  dialogoExcluirPagamento.querySelector('.resumo-pagamento').textContent =
    `Pagamento de ${formatarReais(p.valor)} em ${diaCurto(p.data_hora)}.`;
  dialogoExcluirPagamento.showModal();
}

async function excluirPagamento() {
  const p = pagamentoAExcluir;
  limparErros(dialogoExcluirPagamento);
  const { error } = await enquantoEspera(dialogoExcluirPagamento, () => banco.from('pagamentos_fatura').delete().eq('id', p.id));
  if (error) return mostrarErroGeral(dialogoExcluirPagamento, mensagemErro(error, 'Não foi possível excluir. Tente de novo.'));
  dialogoExcluirPagamento.close();
  await carregar();
  avisarMudanca();
}
