// Testes de validarTransacao (javascript/transacoes-regras.js).
// Por quê: o formulário entrega textos crus; esta função decide o que é válido e
// transforma em centavos e na data_hora no fuso de São Paulo antes de ir ao banco.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarTransacao } from '../transacoes-regras.js';

const ok = { tipo: 'saida', titulo: ' Mercado do mês ', valor: '432,10', data: '2026-11-30',
  hora: '23:30', conta_id: 'abc-123', categoria: ' Mercado ' };

test('transação válida vira registro', () => {
  assert.deepEqual(validarTransacao(ok), { erros: {}, registro: { tipo: 'saida', titulo: 'Mercado do mês',
    valor: 43210, data_hora: '2026-11-30T23:30:00-03:00', conta_id: 'abc-123', categoria: 'Mercado',
    parcelas: 1, repetir: 'nao' } });
});
test('obrigatórios vazios', () => {
  const { erros, registro } = validarTransacao({ tipo: 'entrada', titulo: '', valor: '', data: '', hora: '', conta_id: '', categoria: '' });
  assert.equal(registro, null);
  assert.deepEqual(Object.keys(erros).sort(), ['categoria', 'conta_id', 'data', 'hora', 'titulo', 'valor']);
  assert.equal(erros.conta_id, 'Escolha a conta ou o cartão.');
});
test('valor zero ou negativo', () => {
  assert.equal(validarTransacao({ ...ok, valor: '0' }).erros.valor, 'O valor precisa ser maior que zero.');
  assert.equal(validarTransacao({ ...ok, valor: '-5' }).erros.valor, 'O valor precisa ser maior que zero.');
  assert.equal(validarTransacao({ ...ok, valor: 'abc' }).erros.valor, 'Valor inválido.');
});
test('data e hora impossíveis', () => {
  assert.equal(validarTransacao({ ...ok, data: '2026-02-30' }).erros.data, 'Data inválida.');
  assert.equal(validarTransacao({ ...ok, hora: '24:00' }).erros.hora, 'Hora inválida.');
});
test('limites de tamanho e tipo', () => {
  assert.equal(validarTransacao({ ...ok, titulo: 'x'.repeat(61) }).erros.titulo, 'Use até 60 caracteres.');
  assert.equal(validarTransacao({ ...ok, categoria: 'x'.repeat(31) }).erros.categoria, 'Use até 30 caracteres.');
  assert.equal(validarTransacao({ ...ok, tipo: 'transferencia' }).erros.tipo, 'Escolha entrada ou saída.');
});
import { qualVazio } from '../transacoes-regras.js';

test('lista vazia: o convite de primeiro uso só aparece sem nenhuma transação', () => {
  assert.equal(qualVazio({ total: 0, temFiltro: false }), 'primeiro-uso');
  assert.equal(qualVazio({ total: 0, temFiltro: true }), 'primeiro-uso');
  // virada do mês: histórico existe, mês atual ainda vazio
  assert.equal(qualVazio({ total: 40, temFiltro: false }), 'mes-vazio');
  assert.equal(qualVazio({ total: 40, temFiltro: true }), 'filtro');
});

// Etapa 4: "Repetir" (parcelada / assinatura). O valor digitado na parcelada é o TOTAL da compra.
test('parcelada válida', () => {
  const r = validarTransacao({ ...ok, repetir: 'parcelada', parcelas: '7', tipoConta: 'credito', valor: '3.500,00' });
  assert.deepEqual(r.erros, {});
  assert.equal(r.registro.parcelas, 7);
  assert.equal(r.registro.valor, 350000);
});
test('parcelada: regras', () => {
  const p = { ...ok, repetir: 'parcelada', tipoConta: 'credito' };
  assert.equal(validarTransacao({ ...p, parcelas: '1' }).erros.parcelas, 'De 2 a 48 parcelas.');
  assert.equal(validarTransacao({ ...p, parcelas: '49' }).erros.parcelas, 'De 2 a 48 parcelas.');
  assert.equal(validarTransacao({ ...p, parcelas: '2,5' }).erros.parcelas, 'De 2 a 48 parcelas.');
  assert.equal(validarTransacao({ ...p, parcelas: '3', valor: '0,02' }).erros.valor, 'Valor pequeno demais para 3 parcelas.');
  assert.equal(validarTransacao({ ...p, parcelas: '3', tipoConta: 'corrente' }).erros.repetir, 'Parcelar só em cartão de crédito.');
  assert.equal(validarTransacao({ ...p, parcelas: '3', tipo: 'entrada' }).erros.repetir, 'Só uma saída pode ser parcelada.');
});
test('assinatura só de saída; sem repetir = 1 parcela', () => {
  assert.equal(validarTransacao({ ...ok, repetir: 'assinatura', tipo: 'entrada' }).erros.repetir, 'Assinatura é sempre uma saída.');
  assert.equal(validarTransacao({ ...ok, repetir: 'assinatura', tipoConta: 'corrente' }).registro.repetir, 'assinatura');
  assert.equal(validarTransacao(ok).registro.parcelas, 1);
});

// Etapa 6: "Meta" é categoria reservada para guardar e tirar dinheiro de uma meta.
test('transação nova comum não pode usar a categoria Meta; edição pode', () => {
  const msg = 'A categoria "Meta" é só para guardar ou tirar dinheiro de uma meta.';
  assert.equal(validarTransacao({ ...ok, categoria: ' meta ', nova: true }).erros.categoria, msg);
  assert.equal(validarTransacao({ ...ok, categoria: 'Meta', nova: true }).erros.categoria, msg);
  assert.deepEqual(validarTransacao({ ...ok, categoria: 'Meta' }).erros, {});
  assert.deepEqual(validarTransacao({ ...ok, categoria: 'Metas da casa', nova: true }).erros, {});
});
