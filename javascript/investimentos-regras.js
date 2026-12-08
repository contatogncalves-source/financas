// investimentos-regras.js — regras puras da tela de Investimentos: conferir o ativo digitado,
// decidir se um preço está velho, avisar quando o robô parou, agrupar a lista e mostrar preços.
//
// Por quê separado da tela: regras sem banco nem HTML, testadas no Node (npm test).
// Os preços vêm do robô de cotações (python/cotacoes/), que grava no Supabase; o app só lê.

// Os tipos na ordem em que os grupos aparecem na lista.
export const TIPOS = [
  { id: 'acao', nome: 'Ações', curto: 'Ação', exemplo: 'O ticker da B3, por exemplo PETR4.' },
  { id: 'fii', nome: 'FIIs', curto: 'FII', exemplo: 'O ticker do fundo imobiliário, por exemplo HGLG11.' },
  { id: 'acao_exterior', nome: 'Ações internacionais', curto: 'Internacional', exemplo: 'O ticker nos EUA, por exemplo AAPL.' },
  { id: 'cripto', nome: 'Cripto', curto: 'Cripto', exemplo: 'O símbolo da moeda, por exemplo BTC.' },
  { id: 'tesouro', nome: 'Tesouro Direto', curto: 'Tesouro', exemplo: '' },
  // CDB e LCI no estilo da caixinha: o "código" é um nome livre, e a taxa é uma % do CDI.
  { id: 'cdb', nome: 'CDB e LCI', curto: 'CDB/LCI', exemplo: 'Um nome para lembrar, por exemplo Caixinha Nubank.' },
  { id: 'fundo', nome: 'Fundos', curto: 'Fundo', exemplo: 'O CNPJ da classe, como aparece no extrato.' },
];

// Quantas horas sem atualizar até o preço ser "desatualizado" (conta feriados e o atraso de cada fonte).
const HORAS_ATE_VELHO = { acao: 96, fii: 96, acao_exterior: 96, tesouro: 96, cripto: 24, fundo: 144 };

// dados = { tipo, codigo, nome } vindos do formulário. Devolve { erros, registro }.
export function validarAtivo(dados) {
  const erros = {};
  const tipo = dados.tipo ?? '';
  if (!TIPOS.some((t) => t.id === tipo)) erros.tipo = 'Escolha o tipo.';

  let codigo = (dados.codigo ?? '').trim();
  if (!codigo) erros.codigo = 'Preencha este campo.';
  else if (tipo === 'fundo') {
    const digitos = codigo.replace(/\D/g, ''); // \D = tudo que não é número
    if (digitos.length !== 14) erros.codigo = 'CNPJ com 14 números.';
    // 12345678000190 → 12.345.678/0001-90 (os grupos () da expressão viram $1, $2...)
    else codigo = digitos.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  } else if (tipo === 'cdb') {
    if (codigo.length > 60) erros.codigo = 'Use até 60 caracteres.';
  } else if (tipo !== 'tesouro') {
    codigo = codigo.toUpperCase();
    // Cripto aceita "-" (ex.: USD-C); os tickers, só letras e números.
    const permitido = tipo === 'cripto' ? /^[A-Z0-9-]+$/ : /^[A-Z0-9]+$/;
    if (!permitido.test(codigo)) erros.codigo = 'Use só letras e números.';
  }

  const nome = (dados.nome ?? '').trim();
  if (nome.length > 40) erros.nome = 'Use até 40 caracteres.';

  // Só o CDB tem taxa: "102,5" → 102.5 (% do CDI).
  let taxa = null;
  if (tipo === 'cdb') {
    const texto = String(dados.taxa_cdi ?? '').trim().replace(',', '.');
    taxa = Number(texto);
    if (!texto) erros.taxa_cdi = 'Informe a % do CDI.';
    else if (!/^\d+(\.\d{1,2})?$/.test(texto) || taxa < 1 || taxa > 1000) erros.taxa_cdi = 'De 1 a 1000% do CDI.';
  }

  if (Object.keys(erros).length) return { erros, registro: null };
  const registro = { tipo, codigo, nome: nome || null };
  if (tipo === 'cdb') registro.taxa_cdi = taxa;
  return { erros, registro };
}

// CDI do dia (% ao dia, como o Banco Central publica) → taxa ao ano de um CDB que rende "taxa"% do CDI.
// A % do CDI vale sobre o CDI de CADA DIA, e o ano tem 252 dias úteis: (1 + diário × %)^252 − 1.
export function cdiAoAno(cdiDiario, taxa) {
  const diaDoCdb = (Number(cdiDiario) / 100) * (taxa / 100);
  return ((1 + diaDoCdb) ** 252 - 1) * 100;
}

// 'sem-preco' (o robô ainda não gravou), 'ok' ou 'desatualizado'. agoraIso = a hora de agora (texto ISO).
export function situacaoDoPreco({ tipo, cotado_em: cotadoEm }, agoraIso) {
  if (!cotadoEm) return 'sem-preco';
  const horas = (Date.parse(agoraIso) - Date.parse(cotadoEm)) / 3600000;
  return horas > HORAS_ATE_VELHO[tipo] ? 'desatualizado' : 'ok';
}

const diaMes = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'Etc/GMT+3' });

// Se a execução mais recente do robô (qualquer rotina) passou de 24 horas, devolve o dia dela
// ("26/11") para o aviso; senão, null. Lista vazia também é null (a tela diz "ainda não rodou").
export function roboParado(execucoes, agoraIso) {
  if (!execucoes.length) return null;
  const ultima = Math.max(...execucoes.map((e) => Date.parse(e.fim)));
  if (Date.parse(agoraIso) - ultima <= 24 * 3600000) return null;
  return diaMes.format(new Date(ultima));
}

// [{ tipo, nome, ativos }] na ordem de TIPOS, só os grupos que têm ativos, cada um ordenado pelo código.
export function agruparPorTipo(lista) {
  return TIPOS
    .map((t) => ({
      tipo: t.id,
      nome: t.nome,
      ativos: lista.filter((a) => a.tipo === t.id).sort((a, b) => a.codigo.localeCompare(b.codigo)),
    }))
    .filter((g) => g.ativos.length);
}

// O banco manda o preço como texto ("37.82000000"). Valores a partir de 1: 2 casas (cota de fundo:
// até 8, como no extrato). Abaixo de 1: até 8 casas, para uma moeda de R$ 0,00012345 não virar 0,00.
export function formatarPreco(valor, moeda, tipo) {
  const numero = Number(valor);
  const muitasCasas = numero < 1 || tipo === 'fundo';
  const texto = numero.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: muitasCasas ? 8 : 2,
  });
  return `${moeda === 'USD' ? 'US$' : 'R$'} ${texto}`;
}

// O detalhe da execução que deu problema (ex.: "CDI não respondeu: ..."), ou null se tudo certo.
// Cada rotina guarda só a última execução; vale a mais recente que falhou.
export function problemaDoRobo(execucoes) {
  const falhas = execucoes.filter((e) => !e.ok).sort((a, b) => b.fim.localeCompare(a.fim));
  return falhas.length ? (falhas[0].detalhe || 'erro sem detalhe') : null;
}

// O preço de um ativo subiu ou caiu desde a última vez que o vimos? Devolve 'subiu', 'caiu' ou null
// (null = primeira vez, igual, ou sem preço: não há o que destacar). O banco pode mandar o número como texto.
export function direcaoDoPreco(anterior, atual) {
  if (anterior === null || anterior === undefined || atual === null || atual === undefined) return null;
  const antes = Number(anterior);
  const agora = Number(atual);
  if (!Number.isFinite(antes) || !Number.isFinite(agora) || Math.abs(agora - antes) < 1e-9) return null;
  return agora > antes ? 'subiu' : 'caiu';
}

// Quais ativos aparecem na faixa de cotações que rola: só os que têm preço (sem CDB, com erro ou sem preço).
// Com menos de 3, devolve [] (uma faixa rolando com 1 ou 2 itens não faz sentido).
export function ativosDaFaixa(ativos) {
  const comPreco = ativos.filter((a) => a.tipo !== 'cdb' && !a.erro && a.preco_brl !== null && a.preco_brl !== undefined);
  return comPreco.length >= 3 ? comPreco : [];
}

// Minigráfico (etapa 64): linhas [{ dia: 'AAAA-MM-DD', preco }] do histórico de um ativo → os pontos de uma
// <polyline> (texto "x,y x,y") numa caixa largura × altura, e a direção (cor): se o ativo está na carteira, a do
// rendimento (o % que aparece ao lado, para a cor nunca contradizer o número); senão, se o preço terminou acima ou abaixo do começo.
// Devolve null com menos de 2 dias (não há linha para desenhar). Preço maior = ponto mais alto (y menor).
export function minigrafico(linhas, largura, altura, rendimento = null) {
  if (linhas.length < 2) return null;
  const serie = [...linhas].sort((a, b) => (a.dia < b.dia ? -1 : 1)).map((l) => Number(l.preco));
  const folga = 2; // a linha não encosta na borda
  const menor = Math.min(...serie);
  const maior = Math.max(...serie);
  const pontos = serie.map((preco, i) => {
    const x = Math.round((i * largura) / (serie.length - 1));
    const y = maior === menor ? altura / 2 : folga + ((maior - preco) / (maior - menor)) * (altura - 2 * folga);
    return `${x},${Math.round(y * 10) / 10}`;
  }).join(' ');
  const primeiro = serie[0];
  const ultimo = serie[serie.length - 1];
  const sinal = rendimento === null ? Math.sign(ultimo - primeiro) : Math.sign(Number(rendimento));
  return { pontos, direcao: sinal > 0 ? 'subiu' : sinal < 0 ? 'caiu' : 'igual' };
}
