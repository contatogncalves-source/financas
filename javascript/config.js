// config.js — valores que mudam de pessoa para pessoa, num lugar só.
//
// Por quê: assim o resto do código não tem nomes nem endereços "chumbados" espalhados.
// O app é de um usuário só, então o nome mostrado no cabeçalho fica fixo aqui.

export const NOME_EXIBIDO = 'Gustavo';

// Endereço e chave PÚBLICA do seu projeto no Supabase (veja docs/COMO-CONFIGURAR.md).
// A chave pública ("publishable") pode ficar no site: quem protege os dados é o login
// e as regras de acesso do banco. A chave SECRETA nunca entra neste arquivo.
export const SUPABASE_URL = 'https://dzcjssbxnynlhkbkzlzr.supabase.co';
export const SUPABASE_CHAVE_PUBLICA = 'sb_publishable_jlA3zYLbt9Us3Rt7_LbZXQ_gjNbwVSj';

// Chave PÚBLICA do envio de notificações (VAPID), gerada por python/gerar_vapid.py. Pode ficar no site.
// Vazia = as notificações aparecem como "não configuradas" no Perfil. A chave PRIVADA nunca entra aqui.
export const VAPID_CHAVE_PUBLICA = 'BDoQciF1Ln7fjb2Z3DbGwg1SIL2eCjRg0L5pP7N-qGPL2IlHnLuKOET0dmckONAT6af-OGyfHwYQifjyAxklbU0';
