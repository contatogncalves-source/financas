// contas-regras.js — confere o formulário de conta/cartão e monta o registro para o banco.
//
// Por quê separado da tela: são regras puras (texto entra, resultado sai), sem navegador
// nem internet. Assim dá para testar todas no Node (npm test). O banco também confere
// as mesmas regras (sql/01_contas.sql), como segunda linha de defesa.

import { lerReais } from './dinheiro.js';

export const BANDEIRAS = ['Visa', 'Mastercard', 'Elo', 'American Express', 'Hipercard', 'Outra'];
const LIMITE_TEXTO = 40;

// Devolve { erros, registro }. "erros" é um objeto campo → mensagem (vazio = tudo certo).
// "registro" tem os nomes e tipos das colunas da tabela contas, ou null se houver erro.
export function validarConta(dados) {
  const erros = {};
  // ?? '' : se o campo não veio, trata como texto vazio (evita erro de "undefined.trim")
  const texto = (campo) => (dados[campo] ?? '').trim();

  // Texto obrigatório com no máximo 40 caracteres.
  function textoCurto(campo) {
    const valor = texto(campo);
    if (!valor) erros[campo] = 'Preencha este campo.';
    else if (valor.length > LIMITE_TEXTO) erros[campo] = 'Use até 40 caracteres.';
    return valor;
  }

  // Valor em reais → centavos (ou erro).
  function valor(campo) {
    if (!texto(campo)) {
      erros[campo] = 'Preencha este campo.';
      return null;
    }
    const centavos = lerReais(texto(campo));
    if (centavos === null) erros[campo] = 'Valor inválido.';
    return centavos;
  }

  // Dia do mês: só dígitos, de 1 a 31.
  function dia(campo) {
    const valorTexto = texto(campo);
    const numero = Number(valorTexto);
    if (!/^\d{1,2}$/.test(valorTexto) || numero < 1 || numero > 31) erros[campo] = 'Dia entre 1 e 31.';
    return numero;
  }

  const tipo = dados.tipo;
  if (tipo !== 'corrente' && tipo !== 'credito') {
    erros.tipo = 'Escolha conta ou cartão.';
    return { erros, registro: null };
  }

  // Começa com todos os campos de cartão vazios; o cartão preenche os dele abaixo.
  const registro = {
    tipo,
    descricao: textoCurto('descricao'),
    banco: textoCurto('banco'),
    saldo_inicial: null,
    bandeira: null,
    limite: null,
    ultimos_digitos: null,
    titular: null,
    validade: null,
    dia_fechamento: null,
    dia_vencimento: null,
  };

  if (tipo === 'corrente') {
    registro.saldo_inicial = valor('saldo_inicial'); // pode ser negativo (cheque especial)
  } else {
    registro.bandeira = texto('bandeira');
    if (!BANDEIRAS.includes(registro.bandeira)) erros.bandeira = 'Escolha a bandeira.';

    registro.limite = valor('limite');
    if (registro.limite !== null && registro.limite <= 0 && !erros.limite) {
      erros.limite = 'O limite precisa ser maior que zero.';
    }

    registro.ultimos_digitos = texto('ultimos_digitos');
    if (!/^\d{4}$/.test(registro.ultimos_digitos)) erros.ultimos_digitos = 'Digite os 4 últimos números.';

    registro.titular = textoCurto('titular');

    // O teclado numérico do celular não tem "/": "1132" é aceito e vira "11/32".
    registro.validade = texto('validade').replace(/^(\d{2})(\d{2})$/, '$1/$2');
    // MM/AA: mês 01 a 12, barra, dois dígitos do ano
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(registro.validade)) erros.validade = 'Validade inválida (use MM/AA).';

    registro.dia_fechamento = dia('dia_fechamento');
    registro.dia_vencimento = dia('dia_vencimento');
  }

  // Object.keys(erros).length = quantos erros há (como len(dicionario) no Python)
  return { erros, registro: Object.keys(erros).length ? null : registro };
}
