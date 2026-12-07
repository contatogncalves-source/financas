// Testes de categorias-regras.js: qual ícone uma categoria usa (sem diferenciar maiúsculas) e quais ícones existem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ICONES, iconeDaCategoria } from '../categorias-regras.js';

test('há 36 ícones e cada um tem nome legível e desenho', () => {
  const chaves = Object.keys(ICONES);
  assert.equal(chaves.length, 36);
  for (const chave of chaves) {
    assert.ok(ICONES[chave].nome.length > 0, chave);
    assert.ok(ICONES[chave].desenho.includes('<'), chave);
  }
});

test('acha o ícone da categoria sem diferenciar maiúsculas, minúsculas e espaços nas pontas', () => {
  const mapa = new Map([['mercado', 'mercado'], ['alimentação', 'comida']]);
  assert.equal(iconeDaCategoria(mapa, 'Mercado'), 'mercado');
  assert.equal(iconeDaCategoria(mapa, '  ALIMENTAÇÃO '), 'comida');
});

test('categoria sem ícone, ou com ícone que não existe mais, devolve null', () => {
  const mapa = new Map([['carro', 'foguete']]);
  assert.equal(iconeDaCategoria(mapa, 'Outros'), null);
  assert.equal(iconeDaCategoria(mapa, 'Carro'), null);
  assert.equal(iconeDaCategoria(new Map(), undefined), null);
});
