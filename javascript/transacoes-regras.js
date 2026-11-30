// transacoes-regras.js — confere o formulário de transação e monta o registro para o banco.
//
// Por quê separado da tela: regras puras, testadas no Node (npm test). O banco confere de novo
// (sql/02_transacoes.sql e sql/03_faturas.sql). O valor é sempre positivo: quem diz se entra ou sai é o "tipo".

import { lerReais } from './dinheiro.js';
import { paraDataHora } from './datas.js';

export const CATEGORIAS_PADRAO = ['Mercado', 'Restaurante', 'Transporte', 'Moradia', 'Saúde',
  'Lazer', 'Educação', 'Salário', 'Outros'];

// Uma data só vale se existir no calendário (30/02 não existe). Date.UTC "conserta" datas
// impossíveis (30/02 vira 02/03), então comparamos o dia de volta para descobrir.
// Exportada: as metas (metas-regras.js) conferem o prazo com ela.
export function dataExiste(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [ano, mes, dia] = texto.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

export function validarTransacao(dados) {
  const erros = {};
  const texto = (campo) => (dados[campo] ?? '').trim();

  function textoAte(campo, maximo) {
    const valor = texto(campo);
    if (!valor) erros[campo] = 'Preencha este campo.';
    else if (valor.length > maximo) erros[campo] = `Use até ${maximo} caracteres.`;
    return valor;
  }

  if (dados.tipo !== 'entrada' && dados.tipo !== 'saida') erros.tipo = 'Escolha entrada ou saída.';

  const titulo = textoAte('titulo', 60);
  const categoria = textoAte('categoria', 30);
  // Etapa 6: "Meta" é reservada para guardar/tirar dinheiro de uma meta (feito na tela de Metas).
  // Só vale para transação nova: editar uma transação "Meta" antiga continua livre.
  if (dados.nova && categoria.toLowerCase() === 'meta') {
    erros.categoria = 'A categoria "Meta" é só para guardar ou tirar dinheiro de uma meta.';
  }

  let valor = null;
  if (!texto('valor')) erros.valor = 'Preencha este campo.';
  else {
    valor = lerReais(texto('valor'));
    if (valor === null) erros.valor = 'Valor inválido.';
    else if (valor <= 0) erros.valor = 'O valor precisa ser maior que zero.';
  }

  const data = texto('data');
  if (!data) erros.data = 'Preencha este campo.';
  else if (!dataExiste(data)) erros.data = 'Data inválida.';

  const hora = texto('hora');
  if (!hora) erros.hora = 'Preencha este campo.';
  // 00:00 a 23:59
  else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) erros.hora = 'Hora inválida.';

  const contaId = texto('conta_id');
  if (!contaId) erros.conta_id = 'Escolha a conta ou o cartão.';

  // "Repetir" (etapa 4): 'nao' (padrão), 'parcelada' ou 'assinatura'.
  // tipoConta vem da conta escolhida: 'corrente' ou 'credito'.
  const repetir = dados.repetir || 'nao';
  let parcelas = 1;
  if (repetir === 'parcelada') {
    const n = texto('parcelas');
    // ^\d+$ = só dígitos (nada de "2,5" ou "-3")
    parcelas = /^\d+$/.test(n) ? Number(n) : 0;
    if (parcelas < 2 || parcelas > 48) erros.parcelas = 'De 2 a 48 parcelas.';
    else if (valor > 0 && valor < parcelas) erros.valor = `Valor pequeno demais para ${parcelas} parcelas.`;
    if (dados.tipo === 'entrada') erros.repetir = 'Só uma saída pode ser parcelada.';
    else if (dados.tipoConta !== 'credito') erros.repetir = 'Parcelar só em cartão de crédito.';
  } else if (repetir === 'assinatura' && dados.tipo === 'entrada') {
    erros.repetir = 'Assinatura é sempre uma saída.';
  }

  if (Object.keys(erros).length) return { erros, registro: null };
  return {
    erros,
    registro: { tipo: dados.tipo, titulo, valor, data_hora: paraDataHora(data, hora), conta_id: contaId, categoria,
      parcelas, repetir },
  };
}

// Qual aviso mostrar quando a lista vem vazia. "total" = quantas transações existem ao todo.
// O convite de primeiro uso só aparece quando não há nenhuma; com histórico, é o filtro ou o mês
// que está vazio (ex.: dia 1º, antes do primeiro lançamento do mês).
export function qualVazio({ total, temFiltro }) {
  if (total === 0) return 'primeiro-uso';
  return temFiltro ? 'filtro' : 'mes-vazio';
}
