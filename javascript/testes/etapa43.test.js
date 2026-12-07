// Testes da etapa 43: fatura urgente (botão pulsa), progresso da rolagem e escala do menu que amplia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pagamentoUrgente } from '../faturas-regras.js';
import { progressoDaRolagem } from '../progresso-rolagem.js';
import { escalaDoIcone } from '../dock.js';

const fatura = (situacao, vencimento, restante = 5000) => ({ situacao, vencimento, restante });

test('fatura pulsa quando fechada e vence em até 3 dias (hoje incluído); mais longe, não', () => {
  assert.equal(pagamentoUrgente(fatura('fechada', '2026-12-10'), '2026-12-07'), true);  // 3 dias
  assert.equal(pagamentoUrgente(fatura('fechada', '2026-12-07'), '2026-12-07'), true);  // vence hoje
  assert.equal(pagamentoUrgente(fatura('fechada', '2026-12-11'), '2026-12-07'), false); // 4 dias
});

test('fatura vencida e não paga pulsa; aberta, futura e paga não', () => {
  assert.equal(pagamentoUrgente(fatura('vencida', '2026-12-01'), '2026-12-07'), true);
  assert.equal(pagamentoUrgente(fatura('aberta', '2026-12-08'), '2026-12-07'), false);
  assert.equal(pagamentoUrgente(fatura('futura', '2026-12-08'), '2026-12-07'), false);
  assert.equal(pagamentoUrgente(fatura('paga', '2026-12-08', 0), '2026-12-07'), false);
});

test('vencimento cruzando o mês e o ano conta os dias certos', () => {
  assert.equal(pagamentoUrgente(fatura('fechada', '2027-01-01'), '2026-12-30'), true);  // 2 dias
  assert.equal(pagamentoUrgente(fatura('fechada', '2027-01-05'), '2026-12-30'), false); // 6 dias
});

test('progresso da rolagem vai de 0 a 1 e não passa disso; página que cabe na tela dá 0', () => {
  assert.equal(progressoDaRolagem(0, 2000, 800), 0);
  assert.equal(progressoDaRolagem(600, 2000, 800), 0.5);
  assert.equal(progressoDaRolagem(1200, 2000, 800), 1);
  assert.equal(progressoDaRolagem(1500, 2000, 800), 1);   // elástico do celular passa do fim
  assert.equal(progressoDaRolagem(-30, 2000, 800), 0);    // ... e do começo
  assert.equal(progressoDaRolagem(0, 800, 800), 0);       // nada para rolar
});

test('menu que amplia: o ícone sob o mouse cresce 1,5x; os vizinhos menos; longe volta a 1', () => {
  assert.equal(escalaDoIcone(0), 1.5);
  assert.equal(escalaDoIcone(35), 1.25);
  assert.equal(escalaDoIcone(70), 1);
  assert.equal(escalaDoIcone(200), 1);
  assert.equal(escalaDoIcone(-35), 1.25); // distância para cima também conta
});
