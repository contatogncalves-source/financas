// metas-regras.js — regras puras das Metas: conferir a meta e o movimento (guardar/tirar),
// ordenar a lista, escrever a nota de cada meta e calcular a barra de progresso.
//
// Por quê separado da tela: são contas sem banco nem HTML, testadas no Node (npm test).
// Os números da meta (guardado, falta, R$ por mês, situação) vêm prontos da visão "metas_resumo"
// (sql/06_metas.sql); aqui só decidimos como mostrar e conferimos o que a pessoa digitou.
// O banco confere tudo de novo (ex.: nunca deixa o guardado ficar negativo).

import { lerReais, formatarReais } from './dinheiro.js';
import { paraDataHora, FUSO_FIXO } from './datas.js';
import { dataExiste } from './transacoes-regras.js';

// Meses do mês de "hoje" até o do prazo, contando os dois ('AAAA-MM-DD'). Igual à meses_ate() do banco.
export function mesesAte(prazo, hoje) {
  const meses = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  return meses(prazo) - meses(hoje) + 1;
}

// Soma o valor de hoje do CDB ligado (centavos) ao guardado da meta e refaz falta, por mês e situação.
// O banco só conhece o guardado "à mão"; o CDB muda todo dia, então esta conta é feita na tela.
// guardadoAMao e investido ficam separados para a barra de duas cores e para o "Tirar".
export function comInvestimento(m, investido, hoje) {
  const guardado = m.guardado + investido;
  const falta = Math.max(m.valor - guardado, 0);
  const situacao = m.situacao !== 'concluida' && guardado >= m.valor ? 'concluida' : m.situacao;
  const porMes = situacao === 'aberta' ? Math.ceil(falta / Math.max(mesesAte(m.prazo, hoje), 1)) : null;
  return { ...m, guardadoAMao: m.guardado, investido, guardado, falta, situacao, por_mes: porMes };
}

export const TIPOS_DE_META = ['Viagem', 'Reserva', 'Compra', 'Outros'];

// Lê um valor em reais do formulário: devolve centavos ou escreve o erro em "erros".
function lerValor(texto, erros) {
  if (!texto) { erros.valor = 'Preencha este campo.'; return null; }
  const valor = lerReais(texto);
  if (valor === null) erros.valor = 'Valor inválido.';
  else if (valor <= 0) erros.valor = 'O valor precisa ser maior que zero.';
  return valor;
}

// dados = o que veio do formulário (textos crus). Devolve { erros, registro }; registro só sem erros.
export function validarMeta(dados) {
  const erros = {};
  const texto = (campo) => (dados[campo] ?? '').trim();
  function textoAte(campo, maximo) {
    const valor = texto(campo);
    if (!valor) erros[campo] = 'Preencha este campo.';
    else if (valor.length > maximo) erros[campo] = `Use até ${maximo} caracteres.`;
    return valor;
  }

  const nome = textoAte('nome', 40);
  const tipo = textoAte('tipo', 30);
  const valor = lerValor(texto('valor'), erros);
  const prazo = texto('prazo');
  if (!prazo) erros.prazo = 'Preencha este campo.';
  else if (!dataExiste(prazo)) erros.prazo = 'Data inválida.';
  const contaId = texto('conta_id');
  if (!contaId) erros.conta_id = 'Escolha a conta ou o cartão.';

  if (Object.keys(erros).length) return { erros, registro: null };
  return { erros, registro: { nome, tipo, valor, prazo, conta_id: contaId } };
}

// Guardar ou tirar. contexto = { tipo: 'aporte' | 'retirada', guardado (centavos) }.
// Devolve { erros, valor, data_hora } (valor em centavos).
export function validarMovimento(dados, { tipo, guardado }) {
  const erros = {};
  const texto = (campo) => (dados[campo] ?? '').trim();
  const valor = lerValor(texto('valor'), erros);
  // Tirar não pode passar do que está guardado (o banco também recusa).
  if (tipo === 'retirada' && valor > guardado) erros.valor = `Só há ${formatarReais(guardado)} guardados.`;

  const data = texto('data');
  if (!data) erros.data = 'Preencha este campo.';
  else if (!dataExiste(data)) erros.data = 'Data inválida.';
  const hora = texto('hora');
  if (!hora) erros.hora = 'Preencha este campo.';
  else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) erros.hora = 'Hora inválida.';
  if (!texto('conta_id')) erros.conta_id = 'Escolha a conta ou o cartão.';

  const certo = !Object.keys(erros).length;
  return { erros, valor: certo ? valor : null, data_hora: certo ? paraDataHora(data, hora) : null };
}

// Abertas e atrasadas primeiro (prazo mais perto em cima); concluídas no fim (a mais recente primeiro).
// [...lista] = cópia: sort mexe na lista, e a de quem chamou fica como estava.
export function ordenarMetas(lista) {
  const concluida = (m) => m.situacao === 'concluida';
  return [...lista].sort((a, b) => {
    if (concluida(a) !== concluida(b)) return concluida(a) ? 1 : -1;
    if (concluida(a)) return (b.concluida_em ?? '').localeCompare(a.concluida_em ?? ''); // sem data = concluída só pelo CDB
    return a.prazo.localeCompare(b.prazo);
  });
}

const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric', timeZone: FUSO_FIXO });
// '2027-06-30' → "jun 2027" (formatToParts dá os pedaços; juntamos só o mês, sem ponto, e o ano)
function mesAno(data) {
  const partes = formatoMes.formatToParts(new Date(`${data}T12:00:00-03:00`));
  const pedaco = (tipo) => partes.find((p) => p.type === tipo).value;
  return `${pedaco('month').replace('.', '')} ${pedaco('year')}`;
}

// A frase embaixo de cada meta na lista.
export function notaDaMeta({ situacao, falta, por_mes: porMes, prazo, guardado }) {
  if (situacao === 'concluida') return `Concluída · ${formatarReais(guardado)} guardados`;
  const texto = `Falta ${formatarReais(falta)}`;
  // Atrasada (sem meses pela frente) ou já com tudo guardado: só o que falta.
  if (situacao === 'atrasada' || !falta) return texto;
  return `${texto} · ${formatarReais(porMes)}/mês até ${mesAno(prazo)}`;
}

// Largura da barra, de 0 a 100 (guardado acima da meta para em 100).
export function progresso(guardado, valor) {
  return Math.max(0, Math.min(100, Math.round((guardado / valor) * 100)));
}
