// anel.js — o gráfico "Saiu por categoria" do Início: uma faixa única dividida por categoria, com o total em cima.
// (O nome do arquivo ficou da primeira versão, que era uma rosca.)
//
// Por quê assim: sem biblioteca (o Chart.js saiu do app). Cada categoria é um pedaço da faixa, com largura
// proporcional ao gasto (fatiasDoAnel, em inicio-regras.js, testada no Node; aqui a "volta inteira" vale 100).
// Tocar num pedaço (ou na linha da legenda) mostra a categoria e o valor em cima; as outras esmaecem.
// Os valores são HTML (não SVG): assim o olho de ocultar valores (valores-ocultos.js) também os cobre.
// Regra de segurança: nomes de categoria entram com textContent, nunca innerHTML.

import { fatiasDoAnel } from './inicio-regras.js';
import { formatarReais } from './dinheiro.js';
import { elemento } from './formulario.js';

// area = onde desenhar; lista = [{ categoria, total }] do mês, do maior para o menor.
export function desenharAnel(area, lista) {
  area.textContent = '';
  const fatias = fatiasDoAnel(lista, 100);
  if (!fatias.length) {
    area.append(elemento('p', 'vazio-mini', 'Nada saiu neste mês.'));
    return;
  }
  const total = fatias.reduce((s, f) => s + f.total, 0);
  const caixa = elemento('div', 'anel');
  const nome = elemento('small', '', 'Saiu no mês');
  const valor = elemento('strong', '', formatarReais(total));
  const faixa = elemento('div', 'anel-faixa');
  faixa.setAttribute('role', 'img');
  faixa.setAttribute('aria-label', `Saídas por categoria: ${fatias.map((f) => `${f.categoria} ${f.percentual}%`).join(', ')}`);
  caixa.append(nome, valor, faixa);

  const legenda = elemento('ul', 'anel-legenda');
  const pedacos = [];
  const linhas = [];
  let ativa = -1;
  // Escolher uma categoria: ela fica forte, as outras esmaecem e o topo mostra o valor dela. Escolher de novo desfaz.
  const escolher = (i) => {
    ativa = ativa === i ? -1 : i;
    caixa.classList.toggle('com-escolha', ativa >= 0);
    pedacos.forEach((p, j) => p.classList.toggle('escolhida', j === ativa));
    linhas.forEach((l, j) => l.classList.toggle('escolhida', j === ativa));
    nome.textContent = ativa >= 0 ? fatias[ativa].categoria : 'Saiu no mês';
    valor.textContent = formatarReais(ativa >= 0 ? fatias[ativa].total : total);
  };

  fatias.forEach((f, i) => {
    const pedaco = elemento('i', `anel-pedaco tom-${i}`);
    pedaco.style.flexGrow = f.tamanho; // largura proporcional ao gasto
    pedaco.addEventListener('click', () => escolher(i));
    faixa.append(pedaco);
    pedacos.push(pedaco);

    const li = elemento('li', `anel-linha tom-${i}`);
    const botao = elemento('button', '');
    botao.type = 'button';
    botao.append(elemento('i', 'anel-ponto'), elemento('span', 'anel-nome', f.categoria),
      elemento('span', 'anel-pct', `${f.percentual}%`), elemento('span', 'anel-valor', formatarReais(f.total)));
    botao.addEventListener('click', () => escolher(i));
    li.append(botao);
    legenda.append(li);
    linhas.push(li);
  });

  area.append(caixa, legenda);
  // Dois quadros depois: a faixa já está na tela escondida e então se revela da esquerda para a direita.
  requestAnimationFrame(() => requestAnimationFrame(() => caixa.classList.add('desenha')));
}
