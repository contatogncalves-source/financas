// login.js — entrar, sair e saber quem está logado.
//
// Por quê: o Supabase já guarda a "sessão" (prova de que você entrou) no navegador
// e a renova sozinho. Aqui só embrulhamos as chamadas dele com nomes em português
// e mensagens de erro claras.
//
// "async" e "await": falar com a internet demora. Uma função async devolve uma
// "Promise" (promessa de resultado futuro), e "await" espera esse resultado sem
// travar a tela — parecido com o asyncio do Python.

import { banco } from './supabase.js';
import { mensagemDeErro } from './mensagens.js';

// Tenta entrar. Devolve null se deu certo, ou o texto do erro para mostrar.
export async function entrar(email, senha) {
  try {
    const { error } = await banco.auth.signInWithPassword({ email, password: senha });
    return mensagemDeErro(error);
  } catch (erro) {
    // Sem internet, a chamada pode "estourar" (lançar exceção) em vez de devolver error.
    return mensagemDeErro(erro);
  }
}

export async function sair() {
  await banco.auth.signOut();
}

// Chama "callback" com o usuário (ou null) agora e sempre que a sessão mudar
// (entrou, saiu, sessão expirou). O app usa isso para trocar entre login e casca.
export function aoMudarSessao(callback) {
  banco.auth.onAuthStateChange((_evento, sessao) => callback(sessao ? sessao.user : null));
}
