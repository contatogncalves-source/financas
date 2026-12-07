// Testes de valores-ocultos.js: onde, dentro de um texto, há dinheiro (para borrar quando "ocultar saldo" está ligado).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partirDinheiro } from '../valores-ocultos.js';

const so = (texto) => partirDinheiro(texto).filter((p) => p.dinheiro).map((p) => p.texto);

test('acha cada valor em reais, com sinal e espaço, e deixa o resto do texto', () => {
  assert.deepEqual(so('Falta R$ 1.234,56 · R$ 50,00/mês'), ['R$ 1.234,56', 'R$ 50,00']);
  assert.deepEqual(so('− R$ 12,00'), ['− R$ 12,00']);
  assert.deepEqual(so('+ R$ 3.000,00'), ['+ R$ 3.000,00']);
  assert.deepEqual(so('US$ 12,30'), ['US$ 12,30']);
});

test('a pontuação depois do valor não entra: "R$ 100,00." termina antes do ponto final', () => {
  assert.deepEqual(so('Pagou R$ 100,00.'), ['R$ 100,00']);
  assert.deepEqual(so('Total R$ 1.000, ok'), ['R$ 1.000']);
});

test('juntando os pedaços sai o texto original, e texto sem dinheiro vira um pedaço só', () => {
  const t = 'Gasto R$ 10,00 de R$ 20,00 neste mês';
  assert.equal(partirDinheiro(t).map((p) => p.texto).join(''), t);
  assert.deepEqual(partirDinheiro('Nada aqui'), [{ texto: 'Nada aqui', dinheiro: false }]);
  assert.deepEqual(partirDinheiro(''), []);
});
