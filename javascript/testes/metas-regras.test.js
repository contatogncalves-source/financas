// Testes de metas-regras.js: validar a meta e o movimento (guardar/tirar), ordenar a lista,
// escrever a nota de cada meta e calcular a barra de progresso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarMeta, validarMovimento, ordenarMetas, notaDaMeta, progresso, TIPOS_DE_META } from '../metas-regras.js';
import { formatarReais } from '../dinheiro.js';

const metaOk = { nome: 'Viagem Chile', tipo: 'Viagem', valor: '5.000,00', prazo: '2027-06-30', conta_id: 'c1' };

test('tipos sugeridos', () => {
  assert.deepEqual(TIPOS_DE_META, ['Viagem', 'Reserva', 'Compra', 'Outros']);
});

test('meta: campos vazios, nome longo e valor zero dão erro', () => {
  const { erros, registro } = validarMeta({});
  assert.equal(registro, null);
  assert.equal(erros.nome, 'Preencha este campo.');
  assert.equal(erros.tipo, 'Preencha este campo.');
  assert.equal(erros.valor, 'Preencha este campo.');
  assert.equal(erros.prazo, 'Preencha este campo.');
  assert.equal(erros.conta_id, 'Escolha a conta ou o cartão.');
  assert.equal(validarMeta({ ...metaOk, nome: 'x'.repeat(41) }).erros.nome, 'Use até 40 caracteres.');
  assert.equal(validarMeta({ ...metaOk, tipo: 'x'.repeat(31) }).erros.tipo, 'Use até 30 caracteres.');
  assert.equal(validarMeta({ ...metaOk, valor: '0' }).erros.valor, 'O valor precisa ser maior que zero.');
  assert.equal(validarMeta({ ...metaOk, prazo: '2027-02-30' }).erros.prazo, 'Data inválida.');
});

test('meta certa vira registro em centavos', () => {
  assert.deepEqual(validarMeta(metaOk), {
    erros: {},
    registro: { nome: 'Viagem Chile', tipo: 'Viagem', valor: 500000, prazo: '2027-06-30', conta_id: 'c1' },
  });
});

const mov = { valor: '50,01', data: '2026-11-29', hora: '21:10', conta_id: 'c1' };

test('tirar mais que o guardado dá erro; tirar tudo pode', () => {
  const r = validarMovimento(mov, { tipo: 'retirada', guardado: 5000 });
  assert.equal(r.erros.valor, `Só há ${formatarReais(5000)} guardados.`);
  const ok = validarMovimento({ ...mov, valor: '50,00' }, { tipo: 'retirada', guardado: 5000 });
  assert.deepEqual(ok.erros, {});
  assert.equal(ok.valor, 5000);
  assert.equal(ok.data_hora, '2026-11-29T21:10:00-03:00');
});

test('guardar não tem limite, mas pede valor, data, hora e conta', () => {
  assert.deepEqual(validarMovimento(mov, { tipo: 'aporte', guardado: 0 }).erros, {});
  const { erros } = validarMovimento({}, { tipo: 'aporte', guardado: 0 });
  assert.deepEqual(Object.keys(erros).sort(), ['conta_id', 'data', 'hora', 'valor']);
});

test('ordem: abertas e atrasadas pelo prazo, concluídas no fim (mais recente primeiro)', () => {
  const lista = [
    { id: 'c-velha', situacao: 'concluida', prazo: '2026-01-01', concluida_em: '2026-03-01T10:00:00Z' },
    { id: 'aberta-longe', situacao: 'aberta', prazo: '2028-11-30' },
    { id: 'c-nova', situacao: 'concluida', prazo: '2027-01-01', concluida_em: '2026-11-01T10:00:00Z' },
    { id: 'atrasada', situacao: 'atrasada', prazo: '2026-10-31' },
    { id: 'aberta-perto', situacao: 'aberta', prazo: '2027-06-30' },
  ];
  const copia = [...lista];
  assert.deepEqual(ordenarMetas(lista).map((m) => m.id), ['atrasada', 'aberta-perto', 'aberta-longe', 'c-nova', 'c-velha']);
  assert.deepEqual(lista, copia); // não mexe na lista recebida
});

test('nota de cada situação', () => {
  assert.equal(notaDaMeta({ situacao: 'aberta', falta: 380000, por_mes: 54286, prazo: '2027-06-30', guardado: 120000 }),
    `Falta ${formatarReais(380000)} · ${formatarReais(54286)}/mês até jun 2027`);
  assert.equal(notaDaMeta({ situacao: 'atrasada', falta: 180000, por_mes: null, prazo: '2026-10-31', guardado: 420000 }),
    `Falta ${formatarReais(180000)}`);
  assert.equal(notaDaMeta({ situacao: 'concluida', falta: 0, por_mes: null, prazo: '2027-03-01', guardado: 0 }),
    `Concluída · ${formatarReais(0)} guardados`);
  assert.equal(notaDaMeta({ situacao: 'aberta', falta: 0, por_mes: 0, prazo: '2027-03-01', guardado: 90000 }),
    `Falta ${formatarReais(0)}`);
});

test('progresso vai de 0 a 100', () => {
  assert.equal(progresso(2500, 10000), 25);
  assert.equal(progresso(15000, 10000), 100);
  assert.equal(progresso(0, 10000), 0);
  assert.equal(progresso(-100, 10000), 0);
});
