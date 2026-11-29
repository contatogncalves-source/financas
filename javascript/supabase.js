// supabase.js — cria a conexão com o Supabase (banco de dados + login na nuvem).
//
// Por quê: todos os arquivos que falam com o banco importam o mesmo "banco" daqui,
// em vez de cada um criar a própria conexão.
//
// De onde vem "window.supabase": o index.html carrega a biblioteca oficial do Supabase
// por um <script> da internet (CDN) antes deste arquivo. Ela fica disponível em window.supabase.

import { SUPABASE_URL, SUPABASE_CHAVE_PUBLICA } from './config.js';

// Por que pode ser null:
// - config.js ainda sem URL/chave (antes de você configurar), ou
// - a biblioteca não carregou (primeira abertura sem internet).
// O app.js mostra um aviso nesses casos em vez de quebrar.
export const banco = window.supabase && SUPABASE_URL && SUPABASE_CHAVE_PUBLICA
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA)
  : null;
