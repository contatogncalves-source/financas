// rotas.js — decide qual tela mostrar a partir do "#" da URL.
//
// Por quê: o app é uma página só (index.html). Para trocar de tela sem recarregar,
// usamos o "hash" da URL: tudo o que vem depois do "#", como em .../#metas.
// O navegador avisa quando o hash muda (evento "hashchange"), e o app.js redesenha a tela.
//
// "export" deixa outros arquivos usarem estes nomes com "import" — é o mesmo que
// "from rotas import telaDaRota" no Python. Cada arquivo .js assim é um "módulo".

// Lista das telas que existem. Qualquer outra coisa cai em 'inicio'.
export const TELAS = ['inicio', 'transacoes', 'contas', 'metas', 'investimentos', 'perfil'];

// Recebe algo como "#Metas" ou "#/metas" e devolve "metas".
// Se não reconhecer, devolve "inicio" — assim o app nunca abre numa tela em branco.
export function telaDaRota(hash) {
  // replace com /^[#/]+/ tira todos os "#" e "/" do começo (expressão regular: ^ = início do texto).
  const nome = hash.replace(/^[#/]+/, '').toLowerCase();
  return TELAS.includes(nome) ? nome : 'inicio';
}
