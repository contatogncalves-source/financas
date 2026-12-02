// orcamento-regras.js — regras puras do orçamento por categoria: qual é o limite de cada categoria
// num mês, como está o gasto (ok, atenção, estourou) e o que gravar quando o Gustavo edita os limites.
//
// Por quê separado da tela: são contas sem banco nem HTML, testadas no Node (npm test).
// Valores em centavos. Mês como 'AAAA-MM'. Cada linha do banco (sql/10_orcamento.sql) é
// { id, categoria, mes, valor }: mes vazio (null) = limite FIXO; mes 'AAAA-MM-01' = ajuste só daquele mês.
// Categorias são comparadas sem diferenciar maiúsculas ("Mercado" e "mercado" são a mesma).

const chave = (categoria) => categoria.toLowerCase();

// Limite de cada categoria no mês: o ajuste do mês vence o fixo.
// Devolve [{ categoria, limite, ajustado, fixo }] (fixo = o limite fixo, ou null se só há ajuste).
export function limitesDoMes(linhas, mes) {
  const porCategoria = new Map();
  for (const l of linhas) {
    if (l.mes !== null && l.mes !== `${mes}-01`) continue; // ajuste de outro mês: não vale aqui
    const atual = porCategoria.get(chave(l.categoria)) ?? { categoria: l.categoria, fixo: null, ajuste: null };
    if (l.mes === null) atual.fixo = l.valor;
    else atual.ajuste = l.valor;
    porCategoria.set(chave(l.categoria), atual);
  }
  return [...porCategoria.values()].map((x) => ({
    categoria: x.categoria, limite: x.ajuste ?? x.fixo, ajustado: x.ajuste !== null, fixo: x.fixo,
  }));
}

// 'ok' abaixo de 80% do limite; 'atencao' de 80% até o limite (inclusive); 'estourou' acima dele.
export function situacaoDoGasto(gasto, limite) {
  if (gasto > limite) return 'estourou';
  return gasto * 100 >= limite * 80 ? 'atencao' : 'ok';
}

// gastos = [{ categoria, total }] (o que a função saiu_por_categoria devolve).
// Devolve as linhas do cartão, da mais usada para a menos usada, e o total de quem tem limite.
// percentual é arredondado para baixo (107,5% aparece como 107%) e pode passar de 100.
export function linhasDoOrcamento(limites, gastos) {
  const gastoPorCategoria = new Map(gastos.map((g) => [chave(g.categoria), g.total]));
  const linhas = limites.map((l) => {
    const gasto = gastoPorCategoria.get(chave(l.categoria)) ?? 0;
    return {
      categoria: l.categoria, limite: l.limite, gasto, restante: l.limite - gasto,
      situacao: situacaoDoGasto(gasto, l.limite), percentual: Math.floor((gasto * 100) / l.limite), ajustado: l.ajustado,
    };
  });
  linhas.sort((a, b) => b.gasto / b.limite - a.gasto / a.limite);
  return { linhas, total: { gasto: linhas.reduce((s, l) => s + l.gasto, 0), limite: linhas.reduce((s, l) => s + l.limite, 0) } };
}

// O que gravar ao salvar a janela. modo: 'fixo' (limites de todo mês) ou 'mes' (ajuste só do mês).
// digitados = { categoria: centavos | null } (null = campo vazio). Só olha as categorias que vieram nele.
// No modo 'mes', campo vazio ou igual ao fixo = voltar a seguir o fixo (apaga o ajuste).
// Devolve { inserir: [{ categoria, mes, valor }], atualizar: [{ id, valor }], apagar: [id] }.
export function mudancasDoOrcamento(existentes, modo, mes, digitados) {
  const inserir = [];
  const atualizar = [];
  const apagar = [];
  const achar = (categoria, doMes) => existentes.find((l) => chave(l.categoria) === chave(categoria)
    && (doMes ? l.mes === `${mes}-01` : l.mes === null));
  for (const [categoria, valor] of Object.entries(digitados)) {
    const fixo = achar(categoria, false);
    const atual = modo === 'fixo' ? fixo : achar(categoria, true); // a linha que esta janela edita
    const semLimite = valor === null || (modo === 'mes' && fixo && fixo.valor === valor);
    if (semLimite) {
      if (atual) apagar.push(atual.id);
    } else if (atual) {
      if (atual.valor !== valor) atualizar.push({ id: atual.id, valor });
    } else {
      inserir.push({ categoria, mes: modo === 'fixo' ? null : `${mes}-01`, valor });
    }
  }
  return { inserir, atualizar, apagar };
}
