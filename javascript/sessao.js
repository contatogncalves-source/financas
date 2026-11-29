// sessao.js — decide se a troca de sessão é "de verdade" (alguém entrou ou saiu).
//
// Por quê: o Supabase avisa o app também quando só renova o login (mais ou menos a cada hora)
// e quando o app volta para a frente da tela. Redesenhar a tela nesses avisos apagaria
// o que você estivesse digitando. Função pura (sem navegador) para dar para testar no Node.

// "antes" começa como undefined (app acabou de abrir): a primeira resposta sempre conta.
// O "?." lê o id só se o usuário existir (se for null, dá undefined em vez de erro).
export function sessaoMudou(antes, depois) {
  if (antes === undefined) return true;
  return (antes?.id ?? null) !== (depois?.id ?? null);
}
