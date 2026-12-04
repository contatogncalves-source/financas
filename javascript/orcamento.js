// orcamento.js — o cartão "Orçamento" do Início (uma barra por categoria com limite) e a janela
// para definir os limites: fixos (valem todo mês) ou ajustados só para um mês.
//
// Por quê assim: as contas (limite do mês, situação, o que gravar) estão em orcamento-regras.js, testadas
// no Node. Aqui só tem tela e conversa com o banco (tabela "orcamentos", sql/10_orcamento.sql).
// Regra de segurança: textos do banco (categorias) entram com textContent, nunca innerHTML.

import { banco } from './supabase.js';
import { formatarReais, lerReais } from './dinheiro.js';
import { CATEGORIAS_PADRAO } from './transacoes-regras.js';
import { limitesDoMes, linhasDoOrcamento, mudancasDoOrcamento } from './orcamento-regras.js';
import {
  elemento, centavosParaCampo, mensagemErro, mostrarErroGeral, limparErros, enquantoEspera, enquantoSalva, ligarFechamento,
} from './formulario.js';

let dialogo, modo, mesAberto, rotuloAberto, linhasDoBanco, categoriasDaJanela, avisarMudanca;

// Desenha o cartão dentro de "area" (uma <section>). linhasDoBanco = a tabela orcamentos inteira;
// gastos = [{ categoria, total }] do mês; rotulo = "dez 2026" (para o botão de ajuste).
export function desenharOrcamento(area, { mes, rotulo, linhas, gastos, aoMudar }) {
  area.textContent = '';
  area.append(elemento('h2', '', 'Orçamento'));
  const { linhas: itens, total } = linhasDoOrcamento(limitesDoMes(linhas, mes), gastos);
  const abrir = elemento('button', 'botao-secundario', itens.length ? 'Editar orçamento ›' : 'Definir orçamento ›');
  abrir.type = 'button';
  abrir.addEventListener('click', () => abrirOrcamento(mes, rotulo, aoMudar));
  if (itens.length === 0) {
    area.append(elemento('p', 'ajuda-orcamento', 'Defina quanto quer gastar por categoria e acompanhe aqui.'), abrir);
    return;
  }
  area.append(elemento('p', 'ajuda-orcamento', `Gasto ${formatarReais(total.gasto)} de ${formatarReais(total.limite)}`));
  for (const l of itens) {
    const linha = elemento('div', 'orc-linha');
    const topo = elemento('div', 'orc-topo');
    const nome = elemento('span', '', l.categoria);
    if (l.ajustado) nome.append(elemento('span', 'etiqueta', 'ajustado'));
    topo.append(nome, elemento('span', '', `${formatarReais(l.gasto)} / ${formatarReais(l.limite)}`));
    const barra = elemento('div', 'orc-barra');
    const preenchida = elemento('i', `orc-${l.situacao}`);
    preenchida.style.width = `${Math.min(l.percentual, 100)}%`;
    barra.append(preenchida);
    const rest = l.restante >= 0 ? `Sobram ${formatarReais(l.restante)}` : `Passou ${formatarReais(-l.restante)}`;
    linha.append(topo, barra, elemento('p', l.situacao === 'estourou' ? 'orc-sub orc-passou' : 'orc-sub', rest));
    area.append(linha);
  }
  area.append(abrir);
}

async function abrirOrcamento(mes, rotulo, aoMudar) {
  mesAberto = mes;
  rotuloAberto = rotulo;
  avisarMudanca = aoMudar;
  modo = 'fixo';
  if (!dialogo) criarDialogo();
  limparErros(dialogo);
  dialogo.showModal();
  await carregarJanela();
}

async function carregarJanela() {
  const campos = dialogo.querySelector('.orc-campos');
  campos.textContent = 'Carregando…';
  const [orc, usadas] = await Promise.all([banco.from('orcamentos').select('*'), banco.from('categorias_usadas').select('categoria')]);
  const erro = orc.error || usadas.error;
  if (erro) {
    campos.textContent = '';
    return mostrarErroGeral(dialogo, mensagemErro(erro, 'Não foi possível carregar. Tente de novo.'));
  }
  linhasDoBanco = orc.data;
  // Categorias da janela: as padrão, as já usadas e as que já têm limite (sem repetir maiúsculas/minúsculas).
  const vistas = new Map();
  for (const c of [...CATEGORIAS_PADRAO, ...usadas.data.map((x) => x.categoria), ...orc.data.map((x) => x.categoria)]) {
    if (!vistas.has(c.toLowerCase())) vistas.set(c.toLowerCase(), c);
  }
  categoriasDaJanela = [...vistas.values()];
  desenharCampos();
}

// Um campo por categoria. Modo "fixo": o limite fixo. Modo "mes": o limite que vale neste mês,
// com o fixo como dica (campo vazio ou igual ao fixo = seguir o fixo).
function desenharCampos() {
  limparErros(dialogo);
  const ehMes = modo === 'mes';
  dialogo.querySelector('h3').textContent = ehMes ? `Orçamento de ${rotuloAberto}` : 'Orçamento';
  dialogo.querySelector('.aviso').textContent = ehMes
    ? 'Muda só este mês. Os outros seguem o limite fixo. Campo vazio ou igual ao fixo volta a seguir o fixo.'
    : 'Limite por mês de cada categoria. Deixe vazio para não ter limite.';
  dialogo.querySelector('.trocar-modo').textContent = ehMes ? '‹ Voltar aos limites fixos' : `Ajustar só ${rotuloAberto} ›`;
  const limites = limitesDoMes(linhasDoBanco, mesAberto);
  const campos = dialogo.querySelector('.orc-campos');
  campos.textContent = '';
  categoriasDaJanela.forEach((categoria, i) => {
    const l = limites.find((x) => x.categoria.toLowerCase() === categoria.toLowerCase());
    const fixo = l?.fixo ?? null;
    const valor = ehMes ? (l?.limite ?? null) : fixo;
    const caixa = elemento('div', 'campo');
    const rotulo = elemento('label', '', categoria);
    rotulo.htmlFor = `orc-${i}`;
    if (ehMes && l?.ajustado) rotulo.append(elemento('span', 'etiqueta', 'ajustado'));
    const entrada = elemento('input');
    Object.assign(entrada, { id: `orc-${i}`, name: categoria, inputMode: 'decimal', autocomplete: 'off' });
    entrada.placeholder = ehMes && fixo !== null ? `fixo: ${centavosParaCampo(fixo)}` : 'Sem limite';
    entrada.value = valor === null ? '' : centavosParaCampo(valor);
    caixa.append(rotulo, entrada);
    campos.append(caixa);
  });
}

function criarDialogo() {
  // HTML fixo (nada vindo do banco): pode usar innerHTML. Os campos de categoria entram em desenharCampos.
  dialogo = document.createElement('dialog');
  dialogo.className = 'folha';
  dialogo.setAttribute('aria-labelledby', 'titulo-orcamento');
  dialogo.innerHTML = `
    <form novalidate>
      <div class="alca" aria-hidden="true"></div>
      <h3 id="titulo-orcamento">Orçamento</h3>
      <p class="aviso"></p>
      <p class="login-erro erro-geral" role="alert" hidden></p>
      <div class="orc-campos"></div>
      <button type="button" class="botao-secundario trocar-modo"></button>
      <div class="acoes">
        <button type="button" class="botao-secundario cancelar">Fechar</button>
        <button type="submit" class="botao-principal salvar">Salvar</button>
      </div>
    </form>`;
  document.body.append(dialogo);
  ligarFechamento(dialogo);
  dialogo.querySelector('.trocar-modo').addEventListener('click', () => {
    modo = modo === 'fixo' ? 'mes' : 'fixo';
    desenharCampos(); // o que foi digitado e não salvo é descartado
  });
  dialogo.querySelector('form').addEventListener('submit', salvar);
}

async function salvar(evento) {
  evento.preventDefault();
  const botao = dialogo.querySelector('.salvar');
  if (botao.disabled) return;
  limparErros(dialogo);
  const digitados = {};
  const invalidos = [];
  for (const entrada of dialogo.querySelectorAll('.orc-campos input')) {
    const texto = entrada.value.trim();
    if (texto === '') { digitados[entrada.name] = null; continue; }
    const valor = lerReais(texto);
    if (valor === null || valor <= 0 || valor >= 100000000000000) invalidos.push(entrada);
    else digitados[entrada.name] = valor;
  }
  if (invalidos.length) {
    invalidos.forEach((e) => e.setAttribute('aria-invalid', 'true'));
    invalidos[0].focus();
    return mostrarErroGeral(dialogo, 'Use um valor maior que zero, como 800,00, ou deixe o campo vazio.');
  }
  const { inserir, atualizar, apagar } = mudancasDoOrcamento(linhasDoBanco, modo, mesAberto, digitados);
  botao.textContent = 'Salvando…';
  const erro = await enquantoSalva(dialogo, async () => {
    if (apagar.length) {
      const { error } = await banco.from('orcamentos').delete().in('id', apagar);
      if (error) return error;
    }
    for (const a of atualizar) {
      const { error } = await banco.from('orcamentos').update({ valor: a.valor }).eq('id', a.id);
      if (error) return error;
    }
    if (inserir.length) {
      const { error } = await banco.from('orcamentos').insert(inserir);
      if (error) return error;
    }
    return null;
  });
  botao.textContent = 'Salvar';
  if (erro) return mostrarErroGeral(dialogo, mensagemErro(erro, 'Não foi possível salvar. Tente de novo.'));
  dialogo.close();
  avisarMudanca();
}
