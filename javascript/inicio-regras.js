// inicio-regras.js — regras puras da tela de Início: andar entre meses, último dia do mês,
// juntar categorias pequenas em "Outras" e saber quando um número inclui previsões.
//
// Por quê separado da tela: são contas sem banco nem HTML, testadas no Node (npm test).
// Os valores em si (saldo, entrou, saiu) vêm prontos das funções SQL (sql/05_inicio.sql).
//
// Datas como texto: mês 'AAAA-MM' e dia 'AAAA-MM-DD'. Nesse formato, comparar textos dá a mesma
// resposta que comparar datas.

const doisDigitos = (n) => String(n).padStart(2, '0');

// '2026-12', +1 → '2027-01'. Date.UTC faz a virada do ano sozinho (mês 13 vira janeiro do ano seguinte).
export function mesVizinho(mes, passo) {
  const [ano, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(ano, m - 1 + passo, 1));
  return `${d.getUTCFullYear()}-${doisDigitos(d.getUTCMonth() + 1)}`;
}

// '2028-02' → '2028-02-29'. O "dia 0" do mês seguinte é o último dia deste mês.
export function ultimoDiaDoMes(mes) {
  const [ano, m] = mes.split('-').map(Number);
  return `${mes}-${doisDigitos(new Date(Date.UTC(ano, m, 0)).getUTCDate())}`;
}

// Lista [{ categoria, total }] já em ordem do maior para o menor. Até "maximo" itens, fica igual;
// acima disso, os menores viram uma barra só, "Outras" (o gráfico continua legível no celular).
export function juntarOutras(lista, maximo = 7) {
  if (lista.length <= maximo) return lista;
  // reduce = soma acumulada (como sum(x.total for x in resto) no Python)
  const resto = lista.slice(maximo).reduce((soma, x) => soma + x.total, 0);
  return [...lista.slice(0, maximo), { categoria: 'Outras', total: resto }];
}

// O saldo de um dia inclui previsões (faturas e assinaturas) se esse dia ainda não acabou.
export function temPrevisao(dia, hoje) {
  return dia >= hoje;
}

// Anel de gastos (etapa 63): lista [{ categoria, total }] → fatias do círculo.
// circunferencia = comprimento da volta inteira (2·π·raio); cada fatia é um traço desse comprimento.
// tamanho = o traço da fatia; deslocamento = onde ela começa (negativo: o SVG anda no sentido horário).
// Até 5 categorias + "Outras" (o anel precisa ficar legível), e sem gasto não há fatias.
export function fatiasDoAnel(lista, circunferencia) {
  const itens = juntarOutras(lista.filter((x) => x.total > 0), 5);
  const soma = itens.reduce((s, x) => s + x.total, 0);
  if (soma === 0) return [];
  let comeco = 0;
  return itens.map((x) => {
    const tamanho = (x.total / soma) * circunferencia;
    const fatia = { categoria: x.categoria, total: x.total, percentual: Math.round((x.total * 100) / soma), tamanho, deslocamento: 0 - comeco };
    comeco += tamanho;
    return fatia;
  });
}
