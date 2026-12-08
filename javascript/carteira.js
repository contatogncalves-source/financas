// carteira.js — o detalhe de um ativo (números da carteira e movimentos) e o formulário de
// comprar/vender (na caixinha: aplicar/resgatar).
//
// Por quê separado de investimentos.js: aquela tela lista os ativos; esta parte cuida do dinheiro
// que entra e sai de cada um. As contas (custo médio, caixinha pelo CDI) vêm prontas da função
// carteira() do banco (sql/08_carteira.sql); o banco também confere de novo cada movimento.
//
// "Saiu de" vazio = "Já estava na carteira" (compra antiga): não mexe no saldo de nenhuma conta.
// Regra de segurança: textos do banco entram com textContent, nunca innerHTML.

import { banco } from './supabase.js';
import { formatarReais } from './dinheiro.js';
import { agora, deDataHora } from './datas.js';
import { ligarSegurar } from './segurar.js';
import { rolarTexto } from './rolo.js';
import { formatarPreco } from './investimentos-regras.js';
import { validarMovimento, valorSugerido, formatarPercentual, ajustarQuantidade } from './carteira-regras.js';
import {
  elemento, centavosParaCampo, mensagemErro, mostrarErroGeral, mostrarErrosDosCampos, limparErros,
  enquantoEspera, enquantoSalva, ligarFechamento,
} from './formulario.js';

let dialogoDetalhe, dialogoMov, sincronizarQtd;
let obterDados, aoMudar, editarAtivo;
let atual = null;      // { ativo, linha, movimentos, correntes, dolar } do ativo aberto
let emEdicao = null;   // o movimento sendo editado, ou null
let tipoMov = 'compra';
let valorEditado = false; // o Gustavo mexeu no valor em R$ à mão? (aí paramos de recalcular)

const ehCaixinha = () => atual.ativo.tipo === 'cdb';
const dataBr = (iso) => { const { data } = deDataHora(iso); return `${data.slice(8)}/${data.slice(5, 7)}/${data.slice(0, 4)}`; };
// "+12,34%" em verde, "−5,10%" em tinta
function percentual(x) {
  return elemento('strong', x > 0 ? 'pos' : x < 0 ? 'neg' : '', formatarPercentual(x));
}

// obter(id) → dados frescos do ativo; mudou() → recarrega a lista; editar(ativo) → formulário do ativo.
export async function abrirDetalhe(ativoId, obter, mudou, editar) {
  obterDados = obter;
  aoMudar = mudou;
  editarAtivo = editar;
  if (!dialogoDetalhe) criarDialogos();
  desenharDetalhe(ativoId);
  dialogoDetalhe.showModal();
}

function desenharDetalhe(ativoId) {
  atual = obterDados(ativoId);
  if (!atual) { dialogoDetalhe.close(); return; }  // o ativo sumiu (excluído em outro aparelho)
  const { ativo, linha, movimentos } = atual;
  const caixinha = ehCaixinha();
  dialogoDetalhe.querySelector('h3').textContent = ativo.codigo;
  limparErros(dialogoDetalhe);

  // Os números (sem movimentos ainda: só o convite para comprar).
  const numeros = dialogoDetalhe.querySelector('.numeros');
  numeros.textContent = '';
  const caixa = (rotulo, valor) => {
    const div = elemento('div');
    div.append(elemento('small', '', rotulo), typeof valor === 'string' ? elemento('strong', '', valor) : valor);
    numeros.append(div);
  };
  if (linha) {
    const hoje = linha.sem_preco ? (caixinha ? 'Aguardando o CDI' : '—') : formatarReais(linha.valor_atual);
    if (!caixinha) {
      caixa('Cotas', String(Number(linha.cotas)).replace('.', ','));
      caixa('Preço médio', formatarPreco(linha.preco_medio, ativo.moeda ?? 'BRL', ativo.tipo));
    }
    caixa(caixinha ? 'Valor líquido' : 'Valor hoje', hoje);
    if (caixinha && !linha.sem_preco && linha.imposto !== undefined) caixa('IR + IOF estimados', formatarReais(linha.imposto));
    caixa('Investido', formatarReais(linha.investido));
    if (!caixinha) caixa('Valorização', percentual(linha.valorizacao === null ? null : Number(linha.valorizacao)));
    caixa('Rendimento', percentual(linha.rendimento === null ? null : Number(linha.rendimento)));
  }
  numeros.hidden = !linha;

  dialogoDetalhe.querySelector('.comprar').textContent = caixinha ? 'Aplicar' : 'Comprar';
  const vender = dialogoDetalhe.querySelector('.vender');
  vender.textContent = caixinha ? 'Resgatar' : 'Vender';
  vender.hidden = !linha;   // sem cotas, nada a vender

  // Histórico de movimentos (o mais novo em cima); tocar edita.
  const lista = dialogoDetalhe.querySelector('.movimentos');
  lista.textContent = '';
  if (!movimentos.length) lista.append(elemento('p', 'vazio-mini', caixinha ? 'Nada aplicado ainda.' : 'Nenhuma compra ainda.'));
  const nomeConta = (id) => atual.correntes.find((c) => c.id === id)?.descricao ?? 'conta';
  for (const m of [...movimentos].reverse()) {
    const item = elemento('button', 'mov');
    item.type = 'button';
    const nomes = caixinha ? { compra: 'Aplicação', venda: 'Resgate' } : { compra: 'Compra', venda: 'Venda' };
    const titulo = caixinha ? nomes[m.tipo]
      : `${nomes[m.tipo]} · ${String(Number(m.quantidade)).replace('.', ',')} × ${formatarPreco(m.preco, ativo.moeda ?? 'BRL', ativo.tipo)}`;
    const onde = m.conta_id
      ? `${m.tipo === 'compra' ? 'saiu do' : 'entrou no'} ${nomeConta(m.conta_id)}`
      : (m.tipo === 'compra' ? 'já estava na carteira' : 'sem entrada registrada');
    const esq = elemento('span', '', titulo);
    esq.append(elemento('span', 'det', `${dataBr(m.data_hora)} · ${onde}`));
    // Só os movimentos com conta mexeram no saldo: esses levam o sinal.
    const sinal = m.conta_id ? (m.tipo === 'compra' ? '− ' : '+ ') : '';
    item.append(esq, elemento('span', '', `${sinal}${formatarReais(m.valor)}`));
    item.addEventListener('click', () => abrirMovimento(m.tipo, m));
    lista.append(item);
  }
}

function criarDialogos() {
  dialogoDetalhe = document.createElement('dialog');
  dialogoDetalhe.className = 'folha';
  dialogoDetalhe.setAttribute('aria-labelledby', 'titulo-detalhe-ativo');
  // HTML fixo (nada vindo do banco), por isso pode usar innerHTML.
  dialogoDetalhe.innerHTML = `
    <form method="dialog" novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-detalhe-ativo"></h3>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <div class="numeros"></div>
      <div class="botoes-meta">
        <button type="button" class="botao-secundario comprar">Comprar</button>
        <button type="button" class="botao-secundario vender">Vender</button>
      </div>
      <p class="subtitulo">Movimentos</p>
      <div class="movimentos"></div>
      <div class="acoes"><button type="button" class="botao-secundario cancelar">Fechar</button></div>
      <button type="button" class="excluir editar-ativo">Editar ativo</button>
    </form>`;
  document.body.append(dialogoDetalhe);
  ligarFechamento(dialogoDetalhe);
  dialogoDetalhe.querySelector('.comprar').addEventListener('click', () => abrirMovimento('compra', null));
  dialogoDetalhe.querySelector('.vender').addEventListener('click', () => abrirMovimento('venda', null));
  dialogoDetalhe.querySelector('.editar-ativo').addEventListener('click', () => {
    dialogoDetalhe.close();
    editarAtivo(atual.ativo);
  });

  dialogoMov = document.createElement('dialog');
  dialogoMov.className = 'folha';
  dialogoMov.setAttribute('aria-labelledby', 'titulo-movimento');
  dialogoMov.innerHTML = `
    <form novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-movimento">Comprar</h3>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <div class="linha2">
        <div class="campo"><label for="campo-mov-data">Data</label><input id="campo-mov-data" name="data" type="date"></div>
        <div class="campo"><label for="campo-mov-hora">Hora</label><input id="campo-mov-hora" name="hora" type="time"></div>
      </div>
      <div class="linha2 so-cotas">
        <div class="campo campo-qtd"><label for="campo-mov-qtd">Qtd</label>
          <button type="button" class="qtd-passo" data-passo="-1" aria-label="Diminuir quantidade">−</button>
          <input id="campo-mov-qtd" name="quantidade" inputmode="decimal" placeholder=" " class="com-rolo">
          <span class="qtd-rolo" aria-hidden="true"></span>
          <button type="button" class="qtd-passo" data-passo="1" aria-label="Aumentar quantidade">+</button></div>
        <div class="campo"><label for="campo-mov-preco">Preço</label><input id="campo-mov-preco" name="preco" inputmode="decimal" placeholder=" "></div>
      </div>
      <p class="ajuda ajuda-preco so-cotas"></p>
      <div class="campo"><label for="campo-mov-valor">Valor em R$</label><input id="campo-mov-valor" name="valor" inputmode="decimal" placeholder="0,00"></div>
      <div class="campo"><label for="campo-mov-conta" class="rotulo-conta">Saiu de</label>
        <select id="campo-mov-conta" name="conta_id"></select></div>
      <p class="ajuda ajuda-conta"></p>
      <div class="acoes">
        <button type="button" class="botao-secundario cancelar">Cancelar</button>
        <button type="submit" class="botao-principal salvar">Salvar</button>
      </div>
      <button type="button" class="excluir">Excluir</button>
      <p class="dica-segurar">Segure por 1 segundo. Isso não pode ser desfeito.</p>
    </form>`;
  document.body.append(dialogoMov);
  ligarFechamento(dialogoMov);
  const form = dialogoMov.querySelector('form');
  form.addEventListener('submit', salvarMovimento);
  // Excluir é sem volta: só acontece se o botão for SEGURADO por ~1 segundo (segurar.js).
  ligarSegurar(dialogoMov.querySelector('.excluir'), excluirMovimento, { rotulo: 'Segure para excluir', mensagem: () => 'Excluir este movimento?' });
  // Mudou quantidade ou preço: recalcula o valor (até ele mexer no valor à mão).
  for (const nome of ['quantidade', 'preco']) form[nome].addEventListener('input', sugerirValor);
  // Botões − e +: mudam a quantidade e avisam o campo (evento "input") para o valor em R$ ser recalculado.
  for (const botao of form.querySelectorAll('.qtd-passo')) {
    botao.addEventListener('click', () => {
      form.quantidade.value = ajustarQuantidade(form.quantidade.value, Number(botao.dataset.passo), atual.ativo.tipo);
      form.quantidade.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  form.valor.addEventListener('input', () => { valorEditado = true; });
  // O número da Qtd é desenhado por cima do campo (os dígitos que mudam rolam, rolo.js). O texto do campo fica invisível.
  const roloQtd = form.querySelector('.qtd-rolo');
  let textoQtd = '';
  sincronizarQtd = (animar) => {
    const agoraTexto = form.quantidade.value;
    const subiu = Number(agoraTexto.replace(',', '.')) >= Number(textoQtd.replace(',', '.'));
    if (animar) rolarTexto(roloQtd, textoQtd, agoraTexto, subiu ? 'sobe' : 'desce'); else roloQtd.textContent = agoraTexto;
    textoQtd = agoraTexto;
  };
  form.quantidade.addEventListener('input', () => sincronizarQtd(true));
  form.addEventListener('reset', () => setTimeout(() => sincronizarQtd(false)));
}

function sugerirValor() {
  if (valorEditado || ehCaixinha()) return;
  const form = dialogoMov.querySelector('form');
  const centavos = valorSugerido(form.quantidade.value, form.preco.value, atual.ativo.moeda ?? 'BRL', atual.dolar?.valor);
  form.valor.value = centavos === null ? '' : centavosParaCampo(centavos);
}

const numeroParaCampo = (texto) => (texto === null || texto === undefined ? '' : String(Number(texto)).replace('.', ','));

function abrirMovimento(tipo, movimento) {
  tipoMov = tipo;
  emEdicao = movimento;
  valorEditado = Boolean(movimento);
  const { ativo } = atual;
  const caixinha = ehCaixinha();
  const form = dialogoMov.querySelector('form');
  form.reset();
  limparErros(dialogoMov);
  const verbo = caixinha ? { compra: 'Aplicar em', venda: 'Resgatar de' }[tipo] : { compra: 'Comprar', venda: 'Vender' }[tipo];
  dialogoMov.querySelector('h3').textContent = `${movimento ? 'Editar · ' : ''}${verbo} ${ativo.codigo}`;
  dialogoMov.querySelector('.excluir').hidden = !movimento;
  for (const parte of dialogoMov.querySelectorAll('.so-cotas')) parte.hidden = caixinha;

  // Conta: só contas correntes + a opção sem conta.
  const compra = tipo === 'compra';
  dialogoMov.querySelector('.rotulo-conta').textContent = compra ? 'Saiu de' : 'Entra em';
  form.conta_id.replaceChildren(...atual.correntes.map((c) => new Option(c.descricao, c.id)),
    new Option(compra ? 'Já estava na carteira' : 'Não registrar entrada', ''));
  dialogoMov.querySelector('.ajuda-conta').textContent = compra
    ? '"Já estava na carteira" não mexe no saldo de nenhuma conta.'
    : '"Não registrar entrada" não mexe no saldo de nenhuma conta.';

  if (movimento) {
    const { data, hora } = deDataHora(movimento.data_hora);
    form.data.value = data;
    form.hora.value = hora;
    form.quantidade.value = numeroParaCampo(movimento.quantidade);
    form.preco.value = numeroParaCampo(movimento.preco);
    form.valor.value = centavosParaCampo(movimento.valor);
    form.conta_id.value = movimento.conta_id ?? '';
    dialogoMov.querySelector('.ajuda-preco').textContent = '';
  } else {
    const { data, hora } = agora();
    form.data.value = data;
    form.hora.value = hora;
    form.conta_id.value = atual.correntes[0]?.id ?? '';
    // Preço de hoje vem do robô (pode trocar pelo da nota da corretora).
    if (!caixinha && ativo.preco) {
      form.preco.value = numeroParaCampo(ativo.preco);
      const quando = ativo.cotado_em ? deDataHora(ativo.cotado_em).hora : '';
      dialogoMov.querySelector('.ajuda-preco').textContent =
        `Preço do robô${quando ? ` às ${quando}` : ''}. Pode trocar pelo da nota da corretora.`;
    } else {
      dialogoMov.querySelector('.ajuda-preco').textContent = caixinha ? '' : 'Sem preço do robô: digite o preço que você pagou.';
    }
  }
  sincronizarQtd(false); // mostra no rolo o valor que acabou de ser preenchido (sem animar)
  dialogoMov.showModal();
}

// Cotas que ele tinha na data (para avisar antes do banco); a caixinha o banco confere sozinho.
function cotasNaData(dataHora) {
  if (ehCaixinha()) return undefined;
  let total = 0;
  for (const m of atual.movimentos) {
    // Date.parse = compara instantes (o banco e o formulário escrevem a data de jeitos diferentes)
    if (m.id === emEdicao?.id || Date.parse(m.data_hora) > Date.parse(dataHora)) continue;
    total += (m.tipo === 'compra' ? 1 : -1) * Number(m.quantidade);
  }
  return Math.round(total * 1e8) / 1e8;
}

async function salvarMovimento(evento) {
  evento.preventDefault();
  const botao = dialogoMov.querySelector('.salvar');
  if (botao.disabled) return; // toque duplo
  limparErros(dialogoMov);
  const form = dialogoMov.querySelector('form');
  const dados = {
    tipo: tipoMov, data: form.data.value, hora: form.hora.value, quantidade: form.quantidade.value,
    preco: form.preco.value, valor: form.valor.value, conta_id: form.conta_id.value,
  };
  const previa = validarMovimento(dados, { tipoAtivo: atual.ativo.tipo });
  const { erros, registro } = tipoMov === 'venda' && previa.registro
    ? validarMovimento(dados, { tipoAtivo: atual.ativo.tipo, cotasNaData: cotasNaData(previa.registro.data_hora) })
    : previa;
  if (!registro) return mostrarErrosDosCampos(dialogoMov, erros);

  botao.textContent = 'Salvando…';
  const { error } = await enquantoSalva(dialogoMov, () => (emEdicao
    ? banco.from('movimentos').update(registro).eq('id', emEdicao.id)
    : banco.from('movimentos').insert({ ...registro, ativo_id: atual.ativo.id })));
  botao.textContent = 'Salvar';
  // P0001 = frase do banco (ex.: "Você não tinha essa quantidade nessa data.")
  if (error) return mostrarErroGeral(dialogoMov, mensagemErro(error, 'Não foi possível salvar. Tente de novo.'));
  dialogoMov.close();
  await atualizar();
}

async function excluirMovimento() {
  const { error } = await enquantoEspera(dialogoMov, () => banco.from('movimentos').delete().eq('id', emEdicao.id));
  if (error) return mostrarErroGeral(dialogoMov, mensagemErro(error, 'Não foi possível excluir. Tente de novo.'));
  dialogoMov.close();
  await atualizar();
}

// Recarrega a lista (e os números da carteira) e redesenha o detalhe aberto.
async function atualizar() {
  const id = atual.ativo.id;
  await aoMudar();
  if (dialogoDetalhe.open) desenharDetalhe(id);
}
