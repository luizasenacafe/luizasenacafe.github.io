// Corrida: o jogo do carro, no fim do portfólio. Desvie dos obstáculos e pegue os cristais.
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  if (!$('.game')) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;
  const col = [255, 180, 134];                 // cor das bordas, dos postes e do carro (--betel)
  const mouse = { x: 0, tx: 0 };               // -1 a 1: a pista acompanha de leve o ponteiro

  // Corrida de três faixas num canvas 2D transparente (o céu aparece atrás).
  // Tudo é desenhado em perspectiva a partir de coordenadas de mundo (x lateral,
  // y altura, z distância). Para ficar leve: resolução limitada, sem sombras do
  // canvas, traços agrupados num único caminho e placas pré-desenhadas.
  const game = $('.game'), gameStage = $('.game-stage'), gameCanvas = $('#game-canvas');
  const gctx = gameCanvas ? gameCanvas.getContext('2d', { desynchronized: true }) : null;
  const car = $('.car');
  const gui = { score: $('#g-score'), best: $('#g-best'), speed: $('#g-speed'), title: $('#g-title'), text: $('#g-text'), start: $('#g-start') };
  const ROAD_W = 1.8, LANE = 1.2, Z_NEAR = 1.55, Z_CAR = 2.35, Z_FAR = 150, MAX_SPEED = 2.6;
  const SIGNS = ['v = v₀ + at', 'Δs = v₀t + ½at²', 'F = ma', 'E = ½mv²', 'p = γmv', 'E = γmc²', 'γ = 1/√(1 − v²/c²)', "t' = γt", "L' = L/γ"];
  const BEST_KEY = 'luiza-portfolio-recorde';
  const nf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  const streaks = Array.from({ length: 70 }, () => ({ a: Math.random() * TAU, r: Math.random(), s: 0.4 + Math.random() }));
  const G = {
    state: 'idle',           // idle (vitrine) | playing | over
    t: 0, speed: 0, dist: 0, bonus: 0, best: 0,
    carX: 0, targetX: 0,     // posição lateral do carro e para onde ele vai (mundo)
    ents: [], nextRow: 0,    // obstáculos e cristais; distância em que nasce a próxima fileira
    W: 0, H: 0, k: 1, f: 1, cam: 1, y0: 0, x0: 0, hudTick: 0, surface: null, sprites: [],
  };
  try { G.best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch { /* sem armazenamento: o recorde vale só nesta visita */ }
  if (gui.best) gui.best.textContent = nf.format(G.best);

  function sizeGame() {
    const cw = gameCanvas.clientWidth, ch = gameCanvas.clientHeight;
    G.k = Math.min(devicePixelRatio || 1, cw > 1100 ? 1 : 1.5);          // pixels do canvas por pixel de tela
    G.W = gameCanvas.width = Math.round(cw * G.k);
    G.H = gameCanvas.height = Math.round(ch * G.k);
    G.y0 = G.H * 0.46; G.x0 = G.W / 2;
    // f: pixels por unidade de mundo a um de distância. Em telas em pé ele é limitado pela
    // largura (para as três faixas caberem) e a câmera sobe (cam) para o carro ficar embaixo.
    G.f = Math.min(G.H * 0.9, G.W * 0.64);
    G.cam = Math.max(1, (0.41 * G.H * Z_CAR) / G.f);
    G.surface = gctx.createLinearGradient(0, G.y0, 0, G.H);
    G.surface.addColorStop(0, 'rgba(6,6,14,0)');
    G.surface.addColorStop(0.2, 'rgba(6,6,14,.84)');
    G.surface.addColorStop(1, 'rgba(12,12,24,.95)');
    // o carro (SVG) ocupa 0,9 de faixa e pousa na pista na distância Z_CAR
    const w = (0.9 * G.f) / Z_CAR / G.k;
    car.style.width = w.toFixed(1) + 'px';
    car.style.marginLeft = (-w / 2).toFixed(1) + 'px';
    car.style.top = ((G.y0 + (G.cam * G.f) / Z_CAR) / G.k - (w / 2) * 0.89).toFixed(1) + 'px';
    // placas: cada fórmula é desenhada uma vez numa imagem e depois só redimensionada
    if (!G.sprites.length) G.sprites = SIGNS.map((text) => {
      const c = document.createElement('canvas'), x = c.getContext('2d');
      x.font = "italic 46px Georgia, 'Times New Roman', serif";
      c.width = Math.ceil(x.measureText(text).width + 60); c.height = 88;
      x.fillStyle = 'rgba(6,7,16,.88)'; x.fillRect(0, 0, c.width, c.height);
      x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, c.width - 3, c.height - 3);
      x.font = "italic 46px Georgia, 'Times New Roman', serif";
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, c.width / 2, c.height / 2 + 2);
      return c;
    });
  }

  function startGame() {
    Object.assign(G, { state: 'playing', t: 0, dist: 0, bonus: 0, ents: [], nextRow: 60, speed: 0.8 });
    gui.score.textContent = '0';
    game.classList.add('playing');
    game.classList.remove('hit', 'got');
    gui.start.blur();
  }
  function endGame() {
    const score = Math.floor(G.dist / 3) + G.bonus;
    const record = score > G.best;
    if (record) { G.best = score; try { localStorage.setItem(BEST_KEY, String(score)); } catch { /* idem */ } }
    G.state = 'over';
    game.classList.remove('playing', 'got');
    game.classList.add('hit');
    gui.title.textContent = record ? 'Novo recorde' : 'Fim de jogo';
    gui.text.textContent = `Você fez ${nf.format(score)} pontos. Recorde: ${nf.format(G.best)}.`;
    gui.start.textContent = 'Jogar de novo';
    gui.best.textContent = nf.format(G.best);
    gui.score.textContent = nf.format(score);
  }
  function spawnRow() {
    const lanes = [-1, 0, 1];
    const blocked = Math.random() < clamp(0.2 + G.t / 90, 0, 0.62) ? 2 : 1;
    for (let i = 0; i < blocked; i++) {
      const lane = lanes.splice(Math.floor(Math.random() * lanes.length), 1)[0];
      G.ents.push({ z: Z_FAR, lane, type: Math.random() < 0.5 ? 'wall' : 'rock', spin: Math.random() * TAU });
    }
    // um cristal numa faixa livre, a meio caminho da próxima fileira
    if (Math.random() < 0.45) G.ents.push({ z: Z_FAR + 13, lane: lanes[Math.floor(Math.random() * lanes.length)], type: 'gem', spin: 0 });
  }

  if (game) {
    gui.start.addEventListener('click', startGame);
    game.addEventListener('animationend', (e) => { if (e.target === gameStage) game.classList.remove('hit'); });
    // mouse e toque: o carro vai para onde o ponteiro está
    const aim = (e) => {
      const r = gameStage.getBoundingClientRect();
      mouse.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      G.targetX = clamp(((e.clientX - r.left - r.width / 2) * G.k * Z_CAR) / G.f, -LANE, LANE);
    };
    gameStage.addEventListener('pointermove', aim, { passive: true });
    gameStage.addEventListener('pointerdown', aim, { passive: true });
    // teclado: uma faixa por toque
    addEventListener('keydown', (e) => {
      if (G.state !== 'playing') return;
      const dir = e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' ? -1 : e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' ? 1 : 0;
      if (!dir) return;
      e.preventDefault();
      G.targetX = clamp((Math.round(G.targetX / LANE) + dir) * LANE, -LANE, LANE);
    });
  }

  function updateGame(dt, time) {
    // --- simulação
    if (G.state === 'playing') { G.t += dt; G.speed = Math.min(MAX_SPEED, 0.8 + G.t * 0.045); }
    else G.speed = lerp(G.speed, G.state === 'idle' && !still ? 0.35 : 0, 0.05);
    const step = G.speed * dt * 60;
    G.dist += step;
    G.carX = lerp(G.carX, G.targetX, 0.2);
    if (G.state === 'playing') {
      while (G.dist >= G.nextRow) { spawnRow(); G.nextRow += lerp(36, 23, clamp(G.t / 70)); }
      for (const e of G.ents) {
        e.z -= step;
        if (e.hit || e.z > Z_CAR + 0.7 || e.z < Z_CAR - 0.8) continue;
        if (Math.abs(e.lane * LANE - G.carX) > (e.type === 'gem' ? 0.7 : 0.8)) continue;
        if (e.type === 'gem') {
          e.hit = true; G.bonus += 50;
          game.classList.remove('got'); void game.offsetWidth; game.classList.add('got');
        } else { endGame(); break; }
      }
      G.ents = G.ents.filter((e) => e.z > Z_CAR - 0.4 && !e.hit);
    } else if (G.state === 'over') {
      for (const e of G.ents) e.z -= step;
      G.ents = G.ents.filter((e) => e.z > Z_CAR - 0.4);      // o que já passou do carro some
    }

    // --- desenho
    const ctx = gctx, { W, H, f, y0, cam } = G;
    const x0 = G.x0 - mouse.x * W * 0.02;
    const P = (x, y, z) => [x0 + (x * f) / z, y0 + ((cam - y) * f) / z];
    const rgb = col.join(',');
    const speedN = G.speed / MAX_SPEED;
    ctx.clearRect(0, 0, W, H);

    // riscos de velocidade saindo do ponto de fuga (um único caminho)
    if (speedN > 0.3) {
      const k = (speedN - 0.3) / 0.7, R = Math.hypot(W, H) * 0.6;
      ctx.beginPath();
      for (const s of streaks) {
        s.r += s.s * k * k * dt * 1.6;
        if (s.r > 1) { s.r = 0.02; s.a = Math.random() * TAU; }
        const r1 = s.r * R, r2 = r1 + (20 + k * k * 220) * s.r * G.k, c = Math.cos(s.a), sn = Math.sin(s.a);
        ctx.moveTo(x0 + c * r1, y0 + sn * r1);
        ctx.lineTo(x0 + c * r2, y0 + sn * r2);
      }
      ctx.strokeStyle = `rgba(255,255,255,${(k * 0.4).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // pista
    const nL = P(-ROAD_W, 0, Z_NEAR), nR = P(ROAD_W, 0, Z_NEAR), fL = P(-ROAD_W, 0, Z_FAR), fR = P(ROAD_W, 0, Z_FAR);
    ctx.fillStyle = G.surface;
    ctx.beginPath(); ctx.moveTo(nL[0], nL[1]); ctx.lineTo(nR[0], nR[1]); ctx.lineTo(fR[0], fR[1]); ctx.lineTo(fL[0], fL[1]); ctx.fill();

    // travessas: dão a sensação de velocidade
    ctx.beginPath();
    for (let z = 3 - (G.dist % 3); z < 66; z += 3) {
      if (z < Z_NEAR) continue;
      const a = P(-ROAD_W, 0, z), b = P(ROAD_W, 0, z);
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    }
    ctx.strokeStyle = `rgba(${rgb},.2)`;
    ctx.lineWidth = 1;
    ctx.stroke();

    // tracejado entre as três faixas
    ctx.beginPath();
    for (const x of [-LANE / 2, LANE / 2]) {
      for (let z = -(G.dist % 6); z < 110; z += 6) {
        const z1 = Math.max(z, Z_NEAR), z2 = z + 2.6;
        if (z2 <= Z_NEAR) continue;
        const a = P(x - 0.035, 0, z1), b = P(x + 0.035, 0, z1), c = P(x + 0.035, 0, z2), d = P(x - 0.035, 0, z2);
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fill();

    // bordas: um traço largo e fraco por baixo de um fino e forte faz o papel do brilho
    ctx.beginPath();
    ctx.moveTo(nL[0], nL[1]); ctx.lineTo(fL[0], fL[1]);
    ctx.moveTo(nR[0], nR[1]); ctx.lineTo(fR[0], fR[1]);
    ctx.strokeStyle = `rgba(${rgb},.22)`; ctx.lineWidth = 9 * G.k; ctx.stroke();
    ctx.strokeStyle = `rgb(${rgb})`; ctx.lineWidth = 2 * G.k; ctx.stroke();

    // postes de luz
    ctx.beginPath();
    for (let z = 12 - (G.dist % 12); z < 100; z += 12) {
      if (z < Z_NEAR) continue;
      for (const side of [-1, 1]) {
        const a = P(side * (ROAD_W + 0.4), 0, z), b = P(side * (ROAD_W + 0.4), 0.6, z);
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        ctx.rect(b[0] - 1.5 * G.k, b[1] - 1.5 * G.k, 3 * G.k, 3 * G.k);
      }
    }
    ctx.strokeStyle = `rgba(${rgb},.75)`; ctx.lineWidth = 1.5 * G.k; ctx.stroke();

    // placas com as fórmulas do movimento, de um lado e do outro
    const SPACING = 80;
    for (let n = Math.ceil((G.dist + 130) / SPACING); n * SPACING - G.dist > Z_NEAR + 0.4; n--) {
      const z = n * SPACING - G.dist, side = n % 2 ? 1 : -1, h = (0.62 * f) / z;
      if (h < 9) continue;
      const img = G.sprites[((n % SIGNS.length) + SIGNS.length) % SIGNS.length], w = (h * img.width) / img.height;
      const foot = P(side * (ROAD_W + 1.3), 0, z), head = P(side * (ROAD_W + 1.3), 1.05, z);
      ctx.globalAlpha = clamp(1.3 - z / 110);
      ctx.beginPath(); ctx.moveTo(foot[0], foot[1]); ctx.lineTo(head[0], head[1]);
      ctx.strokeStyle = `rgb(${rgb})`; ctx.lineWidth = Math.max(1, h * 0.05); ctx.stroke();
      ctx.drawImage(img, head[0] - w / 2, head[1] - h, w, h);
    }
    ctx.globalAlpha = 1;

    // obstáculos e cristais, do mais distante ao mais próximo
    for (let i = G.ents.length - 1; i >= 0; i--) {
      const e = G.ents[i];
      if (e.z > Z_FAR || e.z < Z_CAR - 0.4) continue;
      const x = e.lane * LANE, s = f / e.z;                      // s: pixels por unidade de mundo nessa distância
      const [cx, gy] = P(x, 0, e.z);
      ctx.globalAlpha = clamp(1.6 - e.z / 95);
      if (e.type === 'wall') {                                    // barreira: bloco escuro com faixa de alerta
        const w = 1.02 * s, h = 0.78 * s;
        ctx.fillStyle = '#0a0b16'; ctx.fillRect(cx - w / 2, gy - h, w, h);
        ctx.strokeStyle = '#ff3355'; ctx.lineWidth = Math.max(1, 0.05 * s); ctx.strokeRect(cx - w / 2, gy - h, w, h);
        ctx.fillStyle = '#ff3355'; ctx.fillRect(cx - w / 2, gy - h * 0.62, w, h * 0.2);
        ctx.fillStyle = '#fff'; ctx.fillRect(cx - w * 0.06, gy - h * 0.62, w * 0.12, h * 0.2);
      } else if (e.type === 'rock') {                             // asteroide: polígono irregular
        const r = 0.46 * s;
        ctx.beginPath();
        for (let j = 0; j < 8; j++) {
          const a = (j / 8) * TAU + e.spin, rr = r * (0.78 + 0.22 * Math.sin(j * 2.7 + e.spin * 3));
          ctx.lineTo(cx + Math.cos(a) * rr, gy - r + Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fillStyle = '#3a3542'; ctx.fill();
        ctx.strokeStyle = '#ff3355'; ctx.lineWidth = Math.max(1, 0.04 * s); ctx.stroke();
      } else {                                                    // cristal: losango que pulsa
        const r = (0.24 + 0.03 * Math.sin(time * 6)) * s, cy = gy - 0.5 * s;
        ctx.beginPath(); ctx.moveTo(cx, cy - r * 1.4); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r * 1.4); ctx.lineTo(cx - r, cy); ctx.closePath();
        ctx.fillStyle = '#7dfcff'; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, 0.03 * s); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // luz sob o carro e chamas do escapamento, desenhadas aqui para o SVG do carro ficar parado
    const sc = f / Z_CAR, [carPx, carGy] = P(G.carX, 0, Z_CAR);
    ctx.fillStyle = `rgba(${rgb},.3)`;
    ctx.beginPath(); ctx.ellipse(carPx, carGy - 0.02 * sc, 0.5 * sc, 0.06 * sc, 0, 0, TAU); ctx.fill();
    if (speedN > 0.2) {
      const len = (0.08 + speedN * 0.22 * (0.7 + Math.random() * 0.6)) * sc;
      ctx.fillStyle = `rgba(${rgb},.9)`;
      for (const dx of [-0.18, 0.18]) {
        const fx = carPx + dx * sc;
        ctx.beginPath(); ctx.moveTo(fx - 0.03 * sc, carGy - 0.07 * sc); ctx.lineTo(fx + 0.03 * sc, carGy - 0.07 * sc); ctx.lineTo(fx, carGy - 0.07 * sc + len); ctx.fill();
      }
    }

    // carro: só transformações, que o navegador resolve sem redesenhar
    const lean = clamp((G.targetX - G.carX) * 9, -8, 8);
    const shake = still ? 0 : Math.sin(time * 40) * speedN * 1.6;
    car.style.transform = `translate3d(${(((G.carX * f) / Z_CAR - mouse.x * W * 0.02) / G.k).toFixed(1)}px,${shake.toFixed(1)}px,0) rotate(${lean.toFixed(2)}deg)`;

    // painel: atualizado poucas vezes por segundo, para não refazer o layout a cada quadro
    if (++G.hudTick % 6 === 0) {
      const beta = Math.min(0.9999, speedN * 0.9999);
      if (G.state === 'playing') gui.score.textContent = nf.format(Math.floor(G.dist / 3) + G.bonus);
      gui.speed.textContent = beta.toFixed(2).replace('.', ',') + ' c';
    }
  }

  // ------------------------------------------------------------------ laço: só roda com o jogo na tela
  let visivel = false, rodando = false, antes = 0;
  function laco(ms) {
    if (!visivel) { rodando = false; return; }
    const dt = Math.min(0.05, (ms - antes) / 1000 || 0.016); antes = ms;
    mouse.x = lerp(mouse.x, still ? 0 : mouse.tx, 0.07);
    updateGame(dt, ms / 1000);
    requestAnimationFrame(laco);
  }
  new ResizeObserver(sizeGame).observe(gameCanvas); sizeGame();
  new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    if (visivel && !rodando) { rodando = true; antes = performance.now(); requestAnimationFrame(laco); }
  }).observe(gameStage);
})();
