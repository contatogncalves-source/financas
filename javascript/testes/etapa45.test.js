// Testes da etapa 45: letras embaralhando (ocultar saldo) e frases de aviso do Início.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quadroEmbaralhado, MASCARA } from '../ocultar-saldo.js';
import { diasAte } from '../faturas-regras.js';
import { avisosDeFaturas, avisosDoOrcamento } from '../avisos-inicio-regras.js';

test('embaralhar: nada resolvido só tem dígitos novos nas posições variáveis; resolvido total é o destino', () => {
  const sempre7 = () => 0.7;
  assert.equal(quadroEmbaralhado('R$ 4.820,15', 11, sempre7), 'R$ 4.820,15');
  assert.equal(quadroEmbaralhado('R$ 4.820,15', 0, sempre7), 'R$ 7.777,77'); // R$, espaço, ponto e vírgula ficam
  assert.equal(quadroEmbaralhado('R$ 4.820,15', 4, sempre7), 'R$ 4.777,77');  // 4 primeiras posições já no destino
});

test('a máscara tem o tamanho de um valor curto e só pontos no lugar dos números', () => {
  assert.equal(MASCARA, 'R$ ••••••');
  assert.equal(quadroEmbaralhado(MASCARA, 9, () => 0.1), 'R$ ••••••');
  assert.equal(quadroEmbaralhado(MASCARA, 0, () => 0.1), 'R$ 111111'); // '•' também embaralha, como dígito
});

test('dias até o vencimento: hoje 0, amanhã 1, passado negativo, atravessando mês e ano', () => {
  assert.equal(diasAte('2026-12-07', '2026-12-07'), 0);
  assert.equal(diasAte('2026-12-08', '2026-12-07'), 1);
  assert.equal(diasAte('2026-12-01', '2026-12-07'), -6);
  assert.equal(diasAte('2027-01-02', '2026-12-30'), 3);
});

const cartoes = [{ id: 'c1', descricao: 'Itaú Platinum' }, { id: 'c2', descricao: 'Nubank' }];
const fatura = (cartao_id, fatura, fechamento, vencimento, total = 10000, pago = 0) => ({ cartao_id, fatura, fechamento, vencimento, total, pago });

test('aviso de fatura: fechada e vencendo logo vira frase; fatura longe ou paga não', () => {
  const faturas = [
    fatura('c1', '2026-12-01', '2026-11-25', '2026-12-10'),            // fechada, vence em 3 dias
    fatura('c2', '2026-12-01', '2026-11-25', '2026-12-20'),            // vence em 13: não
  ];
  assert.deepEqual(avisosDeFaturas(cartoes, faturas, '2026-12-07'), ['Fatura do Itaú Platinum vence em 3 dias']);
});

test('aviso de fatura: hoje, amanhã e vencida usam as palavras certas', () => {
  const f = (venc) => [fatura('c1', '2026-12-01', '2026-11-25', venc)];
  assert.deepEqual(avisosDeFaturas(cartoes, f('2026-12-07'), '2026-12-07'), ['Fatura do Itaú Platinum vence hoje']);
  assert.deepEqual(avisosDeFaturas(cartoes, f('2026-12-08'), '2026-12-07'), ['Fatura do Itaú Platinum vence amanhã']);
  assert.deepEqual(avisosDeFaturas(cartoes, f('2026-12-05'), '2026-12-07'), ['Fatura do Itaú Platinum venceu há 2 dias']);
  assert.deepEqual(avisosDeFaturas(cartoes, f('2026-12-06'), '2026-12-07'), ['Fatura do Itaú Platinum venceu há 1 dia']);
});

test('aviso de orçamento: só quem está em atenção ou estourou, os 2 mais usados', () => {
  const linhas = [
    { categoria: 'Mercado', situacao: 'estourou', percentual: 120 },
    { categoria: 'Lazer', situacao: 'atencao', percentual: 85 },
    { categoria: 'Carro', situacao: 'atencao', percentual: 81 },
    { categoria: 'Casa', situacao: 'ok', percentual: 10 },
  ];
  assert.deepEqual(avisosDoOrcamento(linhas), ['Mercado passou do limite', 'Lazer: 85% do orçamento']);
  assert.deepEqual(avisosDoOrcamento([{ categoria: 'Casa', situacao: 'ok', percentual: 10 }]), []);
});
