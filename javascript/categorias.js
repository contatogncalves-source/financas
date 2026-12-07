// categorias.js — ícones das categorias: guarda a escolha (banco), desenha a "sigla" das listas e a aba
// "Categorias" do Perfil, onde se escolhe o ícone de cada categoria.
//
// Por quê: antes a bolinha de cada item mostrava as duas primeiras letras da categoria ("AL", "CA").
// Agora, se a categoria tem ícone, ele aparece no lugar das letras; sem ícone, continua igual.
// Os ícones ficam num cache em memória (carregarIcones), assim as listas desenham sem esperar o banco.
// Regra de segurança: textos do banco entram com textContent, nunca innerHTML (os desenhos SVG são só nossos).

import { banco } from './supabase.js';
import { elemento, mensagemErro } from './formulario.js';
import { ICONES, iconeDaCategoria } from './categorias-regras.js';

const NS = 'http://www.w3.org/2000/svg';
let mapa = new Map(); // categoria em minúsculas → chave do ícone
let criadas = [];     // nomes (como foram escritos) das categorias que têm ícone: incluem as criadas na aba, mesmo sem transação
let promessa = null;  // evita buscar de novo a cada tela

// Busca os ícones no banco uma vez (e de novo se `forcar`). Se falhar, as listas ficam com as iniciais.
export function carregarIcones(forcar = false) {
  if (!promessa || forcar) {
    promessa = banco.from('categoria_icones').select('categoria, icone').then(({ data, error }) => {
      if (error) { promessa = null; return mapa; }
      mapa = new Map((data ?? []).map((l) => [l.categoria.trim().toLowerCase(), l.icone]));
      criadas = (data ?? []).map((l) => l.categoria);
      return mapa;
    }, () => { promessa = null; return mapa; });
  }
  return promessa;
}

// Categorias criadas/estilizadas na aba Categorias (entram nas sugestões do formulário de transação).
export const categoriasCriadas = () => criadas;

function desenhoSvg(chave) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icone-categoria');
  svg.innerHTML = ICONES[chave].desenho; // só desenhos fixos deste arquivo, nunca texto do banco
  return svg;
}

// A bolinha de uma categoria nas listas: o ícone escolhido, ou as duas primeiras letras.
export function siglaDaCategoria(categoria) {
  const chave = iconeDaCategoria(mapa, categoria);
  const sigla = elemento('span', 'sigla');
  if (chave) sigla.append(desenhoSvg(chave));
  else sigla.textContent = categoria.slice(0, 2).toUpperCase();
  return sigla;
}

// --- Aba "Categorias" do Perfil ---

export async function desenharCategorias(area) {
  area.textContent = '';
  area.append(elemento('h2', '', 'Categorias'));
  const corpo = elemento('div', 'cat-corpo');
  area.append(corpo);
  corpo.append(elemento('p', 'ajuda-orcamento', 'Toque numa categoria para escolher o ícone dela.'));
  const erro = elemento('p', 'login-erro', '');
  erro.hidden = true;
  const lista = elemento('div', 'cat-lista');
  corpo.append(lista, erro);

  const [usadas] = await Promise.all([banco.from('categorias_usadas').select('categoria'), carregarIcones()]);
  if (!area.isConnected) return;
  if (usadas.error) {
    erro.textContent = mensagemErro(usadas.error, 'Não foi possível carregar as categorias.');
    erro.hidden = false;
    return;
  }
  // Usadas em transações + criadas aqui (sem repetir maiúsculas/minúsculas).
  const nomes = [];
  const juntar = (n) => { if (!nomes.some((x) => x.toLowerCase() === n.trim().toLowerCase())) nomes.push(n.trim()); };
  [...(usadas.data ?? []).map((l) => l.categoria), ...criadas].forEach(juntar);
  nomes.sort((a, b) => a.localeCompare(b, 'pt-BR'));

  let aberta = null; // categoria com a grade de ícones aberta
  const redesenhar = () => {
    lista.textContent = '';
    if (!nomes.length) lista.append(elemento('p', 'vazio-mini', 'Crie sua primeira categoria no botão acima.'));
    for (const nome of nomes) {
      const linha = elemento('button', 'cat-linha');
      linha.type = 'button';
      linha.setAttribute('aria-expanded', String(aberta === nome));
      linha.append(siglaDaCategoria(nome), elemento('span', 'cat-nome', nome),
        elemento('span', 'cat-acao', iconeDaCategoria(mapa, nome) ? 'Trocar' : 'Escolher'));
      linha.addEventListener('click', () => { aberta = aberta === nome ? null : nome; redesenhar(); });
      lista.append(linha);
      if (aberta === nome) lista.append(grade(nome));
    }
  };

  const escolher = async (nome, chave) => {
    const chaveCategoria = nome.trim().toLowerCase();
    const { error } = chave
      ? await banco.from('categoria_icones').upsert({ categoria: nome, icone: chave }, { onConflict: 'user_id,categoria_chave' })
      : await banco.from('categoria_icones').delete().eq('categoria_chave', chaveCategoria);
    if (error) {
      erro.textContent = mensagemErro(error, 'Não foi possível salvar o ícone. Tente de novo.');
      erro.hidden = false;
      return;
    }
    erro.hidden = true;
    if (chave) mapa.set(chaveCategoria, chave); else mapa.delete(chaveCategoria);
    aberta = null;
    redesenhar();
  };

  const grade = (nome) => {
    const caixa = elemento('div', 'cat-grade');
    for (const [chave, { nome: rotulo }] of Object.entries(ICONES)) {
      const botao = elemento('button', 'cat-icone');
      botao.type = 'button';
      botao.setAttribute('aria-label', rotulo);
      botao.setAttribute('aria-pressed', String(iconeDaCategoria(mapa, nome) === chave));
      botao.append(desenhoSvg(chave));
      botao.addEventListener('click', () => escolher(nome, chave));
      caixa.append(botao);
    }
    const sem = elemento('button', 'cat-sem', 'Sem ícone (usar iniciais)');
    sem.type = 'button';
    sem.addEventListener('click', () => escolher(nome, null));
    const envoltorio = elemento('div', 'cat-escolha');
    envoltorio.append(caixa, sem);
    return envoltorio;
  };
  // Botão "+ Nova categoria": nome + ícone. A categoria fica guardada com o ícone e passa a valer nas transações.
  const nova = elemento('button', 'botao-secundario', '+ Nova categoria');
  nova.type = 'button';
  const formulario = elemento('div', 'cat-nova');
  formulario.hidden = true;
  const entrada = elemento('input');
  entrada.maxLength = 30;
  entrada.placeholder = 'Nome da categoria';
  entrada.setAttribute('aria-label', 'Nome da categoria');
  let iconeNovo = null;
  const caixaIcones = elemento('div', 'cat-grade');
  for (const [chave, { nome: rotulo }] of Object.entries(ICONES)) {
    const botao = elemento('button', 'cat-icone');
    botao.type = 'button';
    botao.setAttribute('aria-label', rotulo);
    botao.setAttribute('aria-pressed', 'false');
    botao.append(desenhoSvg(chave));
    botao.addEventListener('click', () => {
      iconeNovo = chave;
      for (const b of caixaIcones.children) b.setAttribute('aria-pressed', String(b === botao));
    });
    caixaIcones.append(botao);
  }
  const criar = elemento('button', 'botao-principal', 'Criar categoria');
  criar.type = 'button';
  criar.addEventListener('click', async () => {
    const nome = entrada.value.trim();
    if (!nome) { erro.textContent = 'Escreva o nome da categoria.'; erro.hidden = false; return; }
    if (nomes.some((x) => x.toLowerCase() === nome.toLowerCase())) { erro.textContent = 'Essa categoria já existe.'; erro.hidden = false; return; }
    if (!iconeNovo) { erro.textContent = 'Escolha um ícone.'; erro.hidden = false; return; }
    criar.disabled = true;
    const { error } = await banco.from('categoria_icones').insert({ categoria: nome, icone: iconeNovo });
    criar.disabled = false;
    if (error) { erro.textContent = mensagemErro(error, 'Não foi possível criar a categoria. Tente de novo.'); erro.hidden = false; return; }
    erro.hidden = true;
    await carregarIcones(true);
    juntar(nome);
    nomes.sort((a, b) => a.localeCompare(b, 'pt-BR'));
    entrada.value = '';
    iconeNovo = null;
    for (const b of caixaIcones.children) b.setAttribute('aria-pressed', 'false');
    formulario.hidden = true;
    redesenhar();
  });
  formulario.append(entrada, caixaIcones, criar);
  nova.addEventListener('click', () => { formulario.hidden = !formulario.hidden; if (!formulario.hidden) entrada.focus(); });
  corpo.insertBefore(formulario, lista);
  corpo.insertBefore(nova, formulario);
  redesenhar();
}
