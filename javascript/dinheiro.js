// dinheiro.js — converte entre o que a pessoa vê ("R$ 1.234,56") e o que o banco guarda (123456).
//
// Por quê em centavos inteiros: o computador guarda números com vírgula de um jeito
// aproximado (0.1 + 0.2 dá 0.30000000000000004, em JS e em Python). Com inteiros
// não existe essa aproximação, então somas de dinheiro sempre batem.

// Intl.NumberFormat é o formatador de números que já vem no navegador e no Node.
// 'pt-BR' + BRL = ponto no milhar, vírgula nos centavos e "R$" na frente.
const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

// 123456 → "R$ 1.234,56"
export function formatarReais(centavos) {
  return formatador.format(centavos / 100);
}

// O texto é um valor em reais negativo? ('− R$ 12,00', '-R$ 12,00'): serve para pintar de vermelho.
export const ehNegativo = (texto) => /^[−-]\s?(?:US|R)\$/.test(texto);

// Dois jeitos aceitos de escrever (com ou sem ponto de milhar), com até 2 casas depois da vírgula:
//   COM_MILHAR: 1.234,56 · 1.000.000      SEM_MILHAR: 1234,5 · 50
// "^" e "$" na expressão regular = o texto inteiro tem que seguir o padrão.
// No máximo 12 dígitos antes da vírgula (até R$ 999 bilhões): acima disso o computador
// começa a arredondar os centavos, então recusamos.
const COM_MILHAR = /^-?\d{1,3}(\.\d{3}){1,3}(,\d{1,2})?$/;
const SEM_MILHAR = /^-?\d{1,12}(,\d{1,2})?$/;

// "1.234,56" → 123456 · texto inválido → null
export function lerReais(texto) {
  // Tira o "R$" (e o espaço depois dele), mantendo o sinal de menos se vier antes: "-R$ 30" → "-30".
  const limpo = texto.trim().replace(/^(-?)R\$\s*/, '$1');
  if (!COM_MILHAR.test(limpo) && !SEM_MILHAR.test(limpo)) return null;
  // tira os pontos de milhar e troca a vírgula por ponto, que é o que o JS entende
  const numero = Number(limpo.replaceAll('.', '').replace(',', '.'));
  // Math.round corrige aproximações como 1234.56 * 100 = 123455.99999999999
  return Math.round(numero * 100);
}
