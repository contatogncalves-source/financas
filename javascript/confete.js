// confete.js — uma rajada de confete discreta (branco, cinza e um toque de verde) quando uma meta é concluída.
//
// Por quê: dar um sinal de que a meta foi atingida. Dura cerca de 2 segundos, não bloqueia toques e some sozinha.
// Quem usa "reduzir movimento" no celular não vê o confete; o aviso em texto (para leitor de tela) aparece sempre.
//
// A física (criarPecas, avancarPecas) é pura e testada no Node; soltarConfete desenha numa tela transparente.

import { elemento } from './formulario.js';

const CORES = ['#ffffff', '#d9d9d9', '#858585', '#3ecf8e'];

// Cria n peças saindo do ponto (x, y) em todas as direções (com um empurrão para cima).
// aleatorio = função que devolve números de 0 a 1 (Math.random; nos testes, uma fixa).
export function criarPecas(n, x, y, aleatorio = Math.random, cores = CORES) {
  return Array.from({ length: n }, (_, i) => {
    const angulo = aleatorio() * Math.PI * 2;
    const forca = 4 + aleatorio() * 7;
    return {
      x, y, vx: Math.cos(angulo) * forca, vy: Math.sin(angulo) * forca - 5,
      w: 5 + aleatorio() * 5, h: 3 + aleatorio() * 4, rot: aleatorio() * 6, vr: (aleatorio() - 0.5) * 0.4,
      cor: cores[i % cores.length], vida: 1,
    };
  });
}

// Avança as peças dt "quadros" (1 = 1/60 s): gravidade, atrito do ar, giro e desbotar.
// Devolve só as que ainda aparecem (têm vida e não caíram para fora da tela de altura "altura").
export function avancarPecas(pecas, dt, altura) {
  for (const p of pecas) {
    p.vy += 0.28 * dt;
    p.vx *= 0.99;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.vida -= 0.0085 * dt;
  }
  return pecas.filter((p) => p.vida > 0 && p.y < altura + 20);
}

// Solta o confete na tela inteira e avisa em texto ("Meta Viagem atingida") para leitores de tela.
export function soltarConfete(aviso) {
  const voz = elemento('p', 'so-leitor-de-tela', aviso);
  voz.setAttribute('role', 'status');
  document.body.append(voz);
  setTimeout(() => voz.remove(), 5000);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const tela = elemento('canvas', 'confete');
  tela.width = innerWidth;
  tela.height = innerHeight;
  document.body.append(tela);
  const pincel = tela.getContext('2d');
  let pecas = criarPecas(90, tela.width / 2, tela.height * 0.55);
  let antes = performance.now();
  const quadro = (agora) => {
    const dt = Math.min((agora - antes) / 16.7, 2); // 16,7 ms = um quadro a 60 por segundo
    antes = agora;
    pecas = avancarPecas(pecas, dt, tela.height);
    pincel.clearRect(0, 0, tela.width, tela.height);
    for (const p of pecas) {
      pincel.save();
      pincel.globalAlpha = Math.max(p.vida, 0);
      pincel.translate(p.x, p.y);
      pincel.rotate(p.rot);
      pincel.fillStyle = p.cor;
      pincel.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      pincel.restore();
    }
    if (pecas.length) requestAnimationFrame(quadro);
    else tela.remove();
  };
  requestAnimationFrame(quadro);
}
