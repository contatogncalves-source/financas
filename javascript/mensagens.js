// mensagens.js — traduz os erros do Supabase para frases claras em português.
//
// Por quê fica num arquivo separado do login.js: esta função não depende do Supabase
// nem do navegador, então dá para testá-la no Node (npm test) sem internet.

// Recebe o erro do Supabase (ou null quando deu certo) e devolve o texto para mostrar.
export function mensagemDeErro(erro) {
  if (!erro) return null;

  const texto = erro.message || '';

  // Sem internet: o navegador nem chega ao Supabase. Chrome diz "Failed to fetch",
  // Firefox diz "NetworkError...".
  if (texto.includes('Failed to fetch') || texto.includes('NetworkError')) {
    return 'Sem conexão com a internet. Tente de novo.';
  }
  if (texto === 'Invalid login credentials') return 'E-mail ou senha incorretos.';
  // 429 = código HTTP de "muitas requisições" (o Supabase limita tentativas seguidas).
  if (erro.status === 429) return 'Muitas tentativas. Espere um minuto e tente de novo.';

  return 'Não foi possível entrar. Tente de novo.';
}
