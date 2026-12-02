// notificacoes-regras.js — regras puras da tela de notificações do Perfil: a chave pública do push
// em bytes, o estado da tela e a lista de tipos de aviso (liga/desliga).
//
// Por quê separado da tela: são contas sem navegador nem banco, testadas no Node (npm test).

// Os tipos de aviso que o robô sabe enviar (iguais ao check de sql/12_avisos_etapa16.sql e aos de python/avisos/regras.py).
export const TIPOS_DE_AVISO = [
  { tipo: 'fatura_vence', rotulo: 'Fatura vence', ajuda: 'Em 3 dias e em 1 dia, com o que falta pagar.' },
  { tipo: 'fatura_fechou', rotulo: 'Fatura fechou', ajuda: 'No dia seguinte ao fechamento, com o valor final.' },
  { tipo: 'assinatura_amanha', rotulo: 'Assinatura cobra amanhã', ajuda: 'No dia anterior, com nome e valor.' },
  { tipo: 'orcamento', rotulo: 'Orçamento', ajuda: 'Quando uma categoria chega a 80% do limite e quando passa dele.' },
  { tipo: 'saldo_negativo', rotulo: 'Saldo negativo previsto', ajuda: 'Quando uma fatura vence em até 3 dias e o saldo previsto fica abaixo de zero.' },
  { tipo: 'meta', rotulo: 'Metas', ajuda: 'Meta atingida e prazo chegando (7 dias e 1 dia).' },
  { tipo: 'ultima_parcela', rotulo: 'Última parcela', ajuda: 'Na véspera da última parcela de uma compra.' },
  { tipo: 'resumo_mes', rotulo: 'Resumo do mês', ajuda: 'No dia 1, o resumo do mês anterior.' },
  { tipo: 'cotacao_parada', rotulo: 'Cotações paradas', ajuda: 'Quando as cotações ficam 2 dias ou mais sem atualizar.' },
];

// A chave pública do push vem em base64url ("-" e "_", sem "="); o navegador pede bytes.
export function chaveParaBytes(texto) {
  const base64 = texto.replaceAll('-', '+').replaceAll('_', '/').padEnd(Math.ceil(texto.length / 4) * 4, '=');
  const binario = atob(base64);
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

// Qual tela mostrar: 'nao-suportado', 'sem-chave' (config.js ainda sem a chave), 'bloqueado' (permissão
// negada no Android), 'desligado' (pode ativar) ou 'ligado' (este aparelho já recebe avisos).
export function estadoDasNotificacoes({ suportado, temChave, permissao, inscrito }) {
  if (!suportado) return 'nao-suportado';
  if (!temChave) return 'sem-chave';
  if (permissao === 'denied') return 'bloqueado';
  return permissao === 'granted' && inscrito ? 'ligado' : 'desligado';
}
