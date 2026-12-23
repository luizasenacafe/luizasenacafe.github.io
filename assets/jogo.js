// Estilingue gravitacional: uma sonda sem motor, gravidade newtoniana e cinco fases.
// O campo mede 1000 x 560; em telas estreitas ele é desenhado em pé, sem mudar a física.
(() => {
  'use strict';
  const L = 1000, A = 560, VMAX = 430, PUXAO = 150, DT = 1 / 240, TEMPO = 14;

  // corpos: m (massa em unidades de G), r (raio). gira: [centro x, centro y, raio, velocidade angular, fase]
  const FASES = [
    { nome: 'Desvio', sonda: [90, 280], alvo: [900, 280, 30], corpos: [{ x: 500, y: 280, r: 62, m: 3.2e6, cor: '#8fb4ff' }],
      dica: 'Arraste para trás, como num estilingue, e solte. O planeta está na frente: mire ao lado e deixe a gravidade trazer a sonda de volta.',
      fim: 'Isso é um desvio gravitacional: a força muda a direção da velocidade. Com a luz das estrelas acontece algo parecido.' },
    { nome: 'Meia-volta', sonda: [90, 120], alvo: [90, 450, 32], corpos: [{ x: 400, y: 285, r: 36, m: 1.7e7, cor: '#ffc98f' }, ...[4, 42, 80, 118, 156, 194].map((x) => ({ x, y: 285, r: 17, m: 0 }))],
      dica: 'O alvo está do outro lado do cinturão de asteroides. Mire acima da estrela, com meia força, e deixe ela girar a sonda.',
      fim: 'Você entrou em órbita. A curva é uma elipse com a estrela num dos focos, o que Kepler descobriu estudando Marte.' },
    { nome: 'Dois corpos', sonda: [90, 90], alvo: [905, 470, 30], corpos: [{ x: 390, y: 350, r: 50, m: 4.2e6, cor: '#8fb4ff' }, { x: 660, y: 215, r: 50, m: 4.2e6, cor: '#ffb486' }, ...[0, 1, 2, 3].map((i) => ({ x: 525 + i * 34, y: 420 + i * 40, r: 17, m: 0 }))],
      dica: 'Dois puxões, uma sonda. Um S entre os planetas costuma funcionar.',
      fim: 'Com um corpo a conta fecha numa fórmula. Com dois puxando a sonda já não: é o problema de três corpos, e o jeito é calcular passo a passo, como este jogo faz.' },
    { nome: 'Relógio', sonda: [90, 280], alvo: [910, 280, 28], corpos: [{ x: 500, y: 280, r: 46, m: 3.6e6, cor: '#ffd9a0' }, { gira: [500, 280, 175, 1.15, 0], r: 30, m: 1.6e6, cor: '#8fb4ff' }, { gira: [500, 280, 175, 1.15, Math.PI], r: 30, m: 1.6e6, cor: '#c9a6ff' }],
      dica: 'Os planetas não param. A hora do lançamento importa tanto quanto a mira.',
      fim: 'Esperar o alinhamento certo tem nome: janela de lançamento. A da Terra para Marte abre a cada 26 meses, mais ou menos.' },
    { nome: 'Buraco negro', sonda: [90, 470], alvo: [90, 90, 28], corpos: [{ x: 610, y: 280, r: 40, m: 1.3e7, negro: true }, ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: 4 + i * 38, y: 280, r: 17, m: 0 })), { x: 420, y: 96, r: 34, m: 0 }, { x: 830, y: 280, r: 24, m: 0 }],
      dica: 'Passe perto, mas não demais. Daqui nem a luz volta.',
      fim: 'Você usou um buraco negro como estilingue e voltou para contar. No centro da Via Láctea, a estrela S2 faz isso a cada 16 anos.' },
  ];
  const onde = (c, t) => { if (!c.gira) return [c.x, c.y]; const [x, y, r, w, f] = c.gira, a = f + w * t; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; };

  // um passo da simulação (salto de rã); devolve null, 'alvo', 'bateu' ou 'fora'
  function acel(f, x, y, t) {
    let ax = 0, ay = 0;
    for (const c of f.corpos) { if (!c.m) continue; const [cx, cy] = onde(c, t), dx = cx - x, dy = cy - y, r2 = dx * dx + dy * dy, k = c.m / (r2 * Math.sqrt(r2)); ax += dx * k; ay += dy * k; }
    return [ax, ay];
  }
  function passo(f, s) {
    let [ax, ay] = acel(f, s.x, s.y, s.t);
    s.vx += ax * DT / 2; s.vy += ay * DT / 2; s.x += s.vx * DT; s.y += s.vy * DT; s.t += DT;
    [ax, ay] = acel(f, s.x, s.y, s.t); s.vx += ax * DT / 2; s.vy += ay * DT / 2;
    if (Math.hypot(s.x - f.alvo[0], s.y - f.alvo[1]) < f.alvo[2]) return 'alvo';
    for (const c of f.corpos) { const [cx, cy] = onde(c, s.t); if (Math.hypot(s.x - cx, s.y - cy) < c.r + 4) return c.negro ? 'caiu' : 'bateu'; }
    if (s.x < -260 || s.x > L + 260 || s.y < -260 || s.y > A + 260) return 'fora';
    return null;
  }
  window.Estilingue = { FASES, passo, VMAX, DT, TEMPO };
  const tela = typeof document !== 'undefined' && document.querySelector('#mesa'); if (!tela) return;

  const x = tela.getContext('2d'), aviso = document.querySelector('#aviso'), prox = document.querySelector('#proxima'), lista = document.querySelector('.fases');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let n = 0, feitas = new Set(), sonda = null, relogio = 0, mira = null, rastros = [], ganhou = false, tentativas = 0, brilho = 0, emPe = false, esc = 1;
  try { feitas = new Set(JSON.parse(localStorage.getItem('estilingue') || '[]')); } catch { /* sem armazenamento */ }
  let teclado = { ang: 0, forca: .55 };

  const botoes = FASES.map((f, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = i + 1; b.setAttribute('aria-label', `Fase ${i + 1}: ${f.nome}`);
    b.addEventListener('click', () => abrir(i)); lista.append(b); return b;
  });
  function marcar() { botoes.forEach((b, i) => { b.setAttribute('aria-pressed', i === n); b.classList.toggle('feita', feitas.has(i)); }); }
  function abrir(i) {
    n = i; sonda = null; mira = null; rastros = []; ganhou = false; tentativas = 0; relogio = 0; teclado = { ang: 0, forca: .55 };
    prox.hidden = true; aviso.textContent = `${FASES[n].nome}. ${FASES[n].dica}`; marcar();
  }
  prox.addEventListener('click', () => { abrir((n + 1) % FASES.length); tela.focus({ preventScroll: true }); });

  function lancar(vx, vy) {
    if (sonda || ganhou) return;
    const f = FASES[n]; tentativas++; sonda = { x: f.sonda[0], y: f.sonda[1], vx, vy, t: relogio, ini: relogio }; rastros.push([[sonda.x, sonda.y]]); if (rastros.length > 4) rastros.shift();
  }
  function acabou(r) {
    sonda = null;
    if (r === 'alvo') {
      ganhou = true; brilho = 1; feitas.add(n); try { localStorage.setItem('estilingue', JSON.stringify([...feitas])); } catch { /* idem */ }
      aviso.textContent = `Chegou em ${tentativas} ${tentativas === 1 ? 'tentativa' : 'tentativas'}. ${FASES[n].fim}`;
      prox.textContent = n === FASES.length - 1 ? 'Jogar de novo' : 'Próxima fase'; prox.hidden = false; marcar();
    } else aviso.textContent = { bateu: 'Bateu. O rastro ficou desenhado: ajuste a partir dele.', caiu: 'Passou do horizonte de eventos. Essa sonda não volta.', fora: 'Escapou para o espaço. Tente menos força ou um ângulo mais fechado.', tempo: 'Ficou em órbita, o que é bonito, mas não chega na estrela. Tente de novo.' }[r];
  }

  // ------------------------------------------------------------------ entrada
  const ponto = (e) => { const b = tela.getBoundingClientRect(), a = (e.clientX - b.left) / esc, c = (e.clientY - b.top) / esc; return emPe ? [L - c, a] : [a, c]; };
  const vel = () => {
    if (mira) { const dx = mira.de[0] - mira.ate[0], dy = mira.de[1] - mira.ate[1], d = Math.hypot(dx, dy), k = Math.min(1, d / PUXAO) * VMAX / (d || 1); return [dx * k, dy * k]; }
    if (document.activeElement === tela && teclado.usa) return [Math.cos(teclado.ang) * teclado.forca * VMAX, Math.sin(teclado.ang) * teclado.forca * VMAX];
    return null;
  };
  tela.addEventListener('pointerdown', (e) => { if (sonda || ganhou) return; const p = ponto(e); mira = { de: p, ate: p }; teclado.usa = false; tela.setPointerCapture(e.pointerId); });
  tela.addEventListener('pointermove', (e) => { if (mira) mira.ate = ponto(e); });
  tela.addEventListener('pointerup', () => { if (!mira) return; const v = vel(); mira = null; if (Math.hypot(...v) > VMAX * .08) lancar(...v); });
  tela.addEventListener('pointercancel', () => { mira = null; });
  tela.addEventListener('keydown', (e) => {
    const g = e.shiftKey ? .01 : .04, k = e.key, gira = emPe ? { ArrowLeft: -g, ArrowRight: g } : { ArrowLeft: -g, ArrowRight: g };
    if (k in gira) teclado.ang += gira[k]; else if (k === 'ArrowUp') teclado.forca = Math.min(1, teclado.forca + g / 2); else if (k === 'ArrowDown') teclado.forca = Math.max(.1, teclado.forca - g / 2);
    else if (k === 'Enter' || k === ' ') { if (ganhou) prox.click(); else if (teclado.usa) lancar(...vel()); } else return;
    teclado.usa = true; e.preventDefault();
  });

  // ------------------------------------------------------------------ desenho
  const disco = (a, b, r, cor) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = cor; x.fill(); };
  function desenhar() {
    const f = FASES[n], d = Math.min(devicePixelRatio || 1, 2), W = tela.clientWidth, H = tela.clientHeight;
    if (tela.width !== Math.round(W * d) || tela.height !== Math.round(H * d)) { tela.width = Math.round(W * d); tela.height = Math.round(H * d); }
    emPe = H > W; esc = emPe ? W / A : W / L;
    if (emPe) x.setTransform(0, -esc * d, esc * d, 0, 0, L * esc * d); else x.setTransform(esc * d, 0, 0, esc * d, 0, 0);
    x.clearRect(-10, -10, L + 20, A + 20);

    // anéis que só indicam onde está cada massa
    for (const c of f.corpos) { if (!c.m) continue; const [a, b] = onde(c, relogio); for (let i = 1; i < 6; i++) { x.beginPath(); x.arc(a, b, c.r + (c.m / 1.3e5) * i * i * .16 + i * 13, 0, 7); x.strokeStyle = `rgba(186,207,255,${.2 / i})`; x.lineWidth = 1; x.stroke(); } }
    // alvo
    const [ax, ay, ar] = f.alvo, pulso = calmo ? 0 : Math.sin(relogio * 2.4) * 2;
    const g = x.createRadialGradient(ax, ay, 0, ax, ay, ar * (1.7 + brilho * 4)); g.addColorStop(0, '#fff'); g.addColorStop(.16, '#fff3d6'); g.addColorStop(.42, 'rgba(255,205,140,.45)'); g.addColorStop(1, 'rgba(255,190,120,0)');
    disco(ax, ay, ar * (1.7 + brilho * 4), g); x.beginPath(); x.arc(ax, ay, ar + pulso, 0, 7); x.strokeStyle = 'rgba(255,214,160,.85)'; x.lineWidth = 1.4; x.stroke();
    // rastros das tentativas
    rastros.forEach((r, i) => { x.beginPath(); for (const p of r) x.lineTo(p[0], p[1]); x.strokeStyle = `rgba(255,180,134,${i === rastros.length - 1 ? .9 : .13 + i * .07})`; x.lineWidth = 1.8; x.stroke(); });
    // corpos
    for (const c of f.corpos) {
      const [a, b] = onde(c, relogio);
      if (c.negro) { const k = x.createRadialGradient(a, b, c.r * .9, a, b, c.r * 2.1); k.addColorStop(0, 'rgba(255,214,160,.95)'); k.addColorStop(.22, 'rgba(255,140,80,.55)'); k.addColorStop(1, 'rgba(255,100,60,0)'); disco(a, b, c.r * 2.1, k); disco(a, b, c.r, '#000'); continue; }
      if (!c.m) { disco(a, b, c.r, '#59668c'); disco(a + c.r * .25, b + c.r * .2, c.r * .34, '#465276'); continue; }
      const k = x.createRadialGradient(a - c.r * .4, b - c.r * .4, c.r * .1, a, b, c.r); k.addColorStop(0, '#fff'); k.addColorStop(.35, c.cor); k.addColorStop(1, '#1b2250'); disco(a, b, c.r, k);
    }
    // mira: mostra só o começo da trajetória, já com a gravidade
    const v = !sonda && !ganhou && vel(), [sx, sy] = f.sonda;
    if (v) {
      const s = { x: sx, y: sy, vx: v[0], vy: v[1], t: relogio }; x.fillStyle = 'rgba(245,240,227,.9)';
      for (let i = 1; i <= 150; i++) { if (passo(f, s)) break; if (i % 14 === 0) disco(s.x, s.y, 2.6 - i / 110, 'rgba(245,240,227,.9)'); }
      x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx - v[0] * PUXAO / VMAX, sy - v[1] * PUXAO / VMAX); x.strokeStyle = 'rgba(255,180,134,.95)'; x.lineWidth = 3; x.stroke();
    }
    const [px, py] = sonda ? [sonda.x, sonda.y] : [sx, sy];
    if (!ganhou) { x.beginPath(); x.arc(px, py, 15, 0, 7); x.strokeStyle = 'rgba(245,240,227,.5)'; x.lineWidth = 1.2; if (!sonda) x.stroke(); disco(px, py, 6.5, '#f5f0e3'); }
  }

  let antes = 0, sobra = 0, visivel = false, rodando = false;
  function laco(t) {
    if (!visivel) { rodando = false; return; }
    const dt = Math.min(.05, (t - antes) / 1000); antes = t; sobra += dt; brilho *= Math.exp(-dt * 1.6);
    while (sobra >= DT) {
      sobra -= DT; if (!mira || FASES[n].corpos.some((c) => c.gira)) relogio += DT;
      if (!sonda) continue;
      sonda.t = relogio; const r = passo(FASES[n], sonda) || (relogio - sonda.ini > TEMPO ? 'tempo' : null), tr = rastros[rastros.length - 1], u = tr[tr.length - 1];
      if (Math.hypot(sonda.x - u[0], sonda.y - u[1]) > 4) tr.push([sonda.x, sonda.y]);
      if (r) acabou(r);
    }
    desenhar(); requestAnimationFrame(laco);
  }
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel && !rodando) { rodando = true; antes = performance.now(); requestAnimationFrame(laco); } }).observe(tela);
  abrir(Math.min(FASES.length - 1, [0, 1, 2, 3, 4].find((i) => !feitas.has(i)) ?? 0)); desenhar();
})();
