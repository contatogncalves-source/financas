// categorias-regras.js — regras puras dos ícones de categoria: quais ícones existem e qual a categoria usa.
//
// Por quê: as categorias são texto livre ("Mercado", "mercado"). Cada uma pode ganhar um ícone, escolhido
// na aba Categorias do Perfil e guardado no banco (sql/14_categoria_icones.sql). Aqui não há tela nem banco.
// Os desenhos são SVG de traço (viewBox 24x24), no mesmo estilo dos ícones do menu; vivem no código, sem biblioteca.

export const ICONES = {
  comida: { nome: 'Comida', desenho: '<path d="M5 3v7a2 2 0 0 0 2 2v9M9 3v7a2 2 0 0 1-2 2M7 3v6"/><path d="M17 3c-2 1-3 4-3 7 0 2 1 3 3 3v8"/>' },
  mercado: { nome: 'Mercado', desenho: '<path d="M3 4h2l2 11h10l2-8H7"/><circle cx="9" cy="19" r="1.3"/><circle cx="16" cy="19" r="1.3"/>' },
  carro: { nome: 'Carro', desenho: '<path d="M5 16l1.5-5a2 2 0 0 1 2-1.5h7a2 2 0 0 1 2 1.5L19 16"/><rect x="3" y="16" width="18" height="4" rx="1.5"/>' },
  transporte: { nome: 'Transporte', desenho: '<rect x="5" y="4" width="14" height="13" rx="2"/><path d="M5 11h14M8 20v-3M16 20v-3"/>' },
  casa: { nome: 'Casa', desenho: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>' },
  saude: { nome: 'Saúde', desenho: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>' },
  lazer: { nome: 'Lazer', desenho: '<rect x="3" y="8" width="18" height="9" rx="4"/><path d="M8 10.5v4M6 12.5h4"/><circle cx="15" cy="12" r=".8"/><circle cx="17.5" cy="14" r=".8"/>' },
  cinema: { nome: 'Cinema', desenho: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 10h4M3 14h4M17 10h4M17 14h4"/>' },
  livro: { nome: 'Livros', desenho: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>' },
  educacao: { nome: 'Educação', desenho: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/>' },
  viagem: { nome: 'Viagem', desenho: '<path d="M21 4L3 11l7 3 3 7z"/><path d="M10 14l11-10"/>' },
  presente: { nome: 'Presente', desenho: '<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M12 9v11M4 13h16"/><path d="M12 9c-2-4-6-3-5-1 .5 1 3 1 5 1zM12 9c2-4 6-3 5-1-.5 1-3 1-5 1z"/>' },
  pet: { nome: 'Pet', desenho: '<circle cx="6" cy="10" r="1.6"/><circle cx="10" cy="6.5" r="1.6"/><circle cx="14" cy="6.5" r="1.6"/><circle cx="18" cy="10" r="1.6"/><path d="M7 18c0-3 2-5 5-5s5 2 5 5c0 2-2 2-3 1.5-1-.5-2-.5-3 0-1 .5-4 .5-4-1.5z"/>' },
  roupa: { nome: 'Roupas', desenho: '<path d="M8 4L3 7l2 4 3-1v10h8V10l3 1 2-4-5-3a4 4 0 0 1-8 0z"/>' },
  contas: { nome: 'Contas', desenho: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>' },
  internet: { nome: 'Internet', desenho: '<path d="M3 9a14 14 0 0 1 18 0M6 12.5a10 10 0 0 1 12 0M9 16a5.5 5.5 0 0 1 6 0"/><circle cx="12" cy="19" r=".8"/>' },
  academia: { nome: 'Academia', desenho: '<path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12"/>' },
  cafe: { nome: 'Café', desenho: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3"/>' },
};

// Chave do ícone da categoria, ou null (sem ícone escolhido, ou o ícone saiu da lista).
// `mapa` = Map de categoria em minúsculas → chave do ícone (como vem do banco).
export function iconeDaCategoria(mapa, categoria) {
  const chave = mapa.get((categoria ?? '').trim().toLowerCase());
  return chave && chave in ICONES ? chave : null;
}
