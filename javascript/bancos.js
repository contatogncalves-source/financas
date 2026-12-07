// bancos.js — acha a logo de um banco pelo nome digitado.
//
// Por quê: o banco é digitado à mão no cadastro ("Itaú", "itau", "Banco Itaú"). Tiramos acentos,
// maiúsculas e a palavra "banco" para comparar com os nomes das logos em icones/bancos/.

const LOGOS = {
  'nubank': 'nubank', 'nu': 'nubank',
  'itau': 'itau', 'itau unibanco': 'itau',
  'bradesco': 'bradesco',
  'do brasil': 'banco-do-brasil', 'bb': 'banco-do-brasil',
  'caixa': 'caixa', 'caixa economica federal': 'caixa',
  'santander': 'santander',
  'inter': 'inter',
  'c6': 'c6-bank', 'c6 bank': 'c6-bank',
  'btg': 'btg-pactual', 'btg pactual': 'btg-pactual',
  'mercado pago': 'mercado-pago',
  'picpay': 'picpay',
  'xp': 'xp', 'xp investimentos': 'xp',
};

// "Banco Itaú " → "itau". normalize('NFD') separa a letra do acento; o replace apaga os acentos.
function simplificar(nome) {
  return nome.normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/^banco\s+/, '').replace(/\s+/g, ' ').trim();
}

// Caminho da logo (para um <img>) ou null se não tivermos a logo desse banco.
export function logoDoBanco(nome) {
  const arquivo = LOGOS[simplificar(nome ?? '')];
  return arquivo ? `icones/bancos/${arquivo}.svg` : null;
}

// Paleta do fundo do cartão: [cor principal do banco, versão escura, versão clara]. Mesma chave das logos.
const CORES = {
  'nubank': ['#820AD1', '#3A0463', '#B05CF0'],
  'itau': ['#EC7000', '#7A3400', '#FF9A3D'],
  'bradesco': ['#CC092F', '#6B0518', '#E8506B'],
  'banco-do-brasil': ['#0B3C8C', '#051C47', '#3F7BD6'],
  'caixa': ['#0070AF', '#003B5E', '#4FA6DE'],
  'santander': ['#EC0000', '#7A0000', '#FF5A5A'],
  'inter': ['#FF7A00', '#8A3F00', '#FFA84D'],
  'c6-bank': ['#2B2B2B', '#0F0F0F', '#6E6E6E'],
  'btg-pactual': ['#0A2A7A', '#000F33', '#3D63C9'],
  'mercado-pago': ['#009EE3', '#00577F', '#5CC8F5'],
  'picpay': ['#11C76F', '#08623A', '#5CE0A0'],
  'xp': ['#262626', '#0D0D0D', '#FFC800'],
};
const COR_PADRAO = ['#3A3A3A', '#111111', '#7A7A7A']; // banco sem paleta cadastrada: cinza neutro

export function corDoBanco(nome) {
  return CORES[LOGOS[simplificar(nome ?? '')]] ?? COR_PADRAO;
}
