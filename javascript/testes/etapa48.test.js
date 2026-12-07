import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posicaoDoReflexo } from '../reflexo.js';

test('posição do reflexo é relativa ao canto do cartão', () => {
  assert.deepEqual(posicaoDoReflexo({ left: 10, top: 20, width: 300, height: 150 }, 110, 70), { x: 100, y: 50 });
});

test('o reflexo não sai do cartão', () => {
  const r = { left: 0, top: 0, width: 300, height: 150 };
  assert.deepEqual(posicaoDoReflexo(r, -50, 999), { x: 0, y: 150 });
});
