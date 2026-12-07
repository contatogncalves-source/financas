// Testes de fade.js: o atraso de cada item da lista (um depois do outro, só os 10 primeiros).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atrasoDoItem } from '../fade.js';

test('atraso: 90 ms a mais por item, e depois do décimo item não anima', () => {
  assert.equal(atrasoDoItem(0), 0);
  assert.equal(atrasoDoItem(1), 90);
  assert.equal(atrasoDoItem(9), 810);
  assert.equal(atrasoDoItem(10), null);
  assert.equal(atrasoDoItem(250), null);
});
