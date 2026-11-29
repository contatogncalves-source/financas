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
