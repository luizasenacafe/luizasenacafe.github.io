// Portfólio: a rolagem aponta o telescópio. Cada trecho com data-ceu tem um alvo real no céu.
(() => {
  'use strict';
  const { V, RAD, calmo, morros, hex, mix, rgb } = window.Ceu;
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const prende = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const suave = (t) => t * t * (3 - 2 * t);

  // ra, dec: centro do campo (graus, J2000). fov: altura do campo. em: onde o centro cai na tela (frações).
  // cel: o mesmo em telas estreitas. linhas: constelações traçadas. nomes: rótulos [texto, ra, dec].
  // lente: [x, y, força] quando não há cursor. disco: raio de Betelgeuse em frações da altura.
  const ALVOS = {
    cruzeiro: { ra: 188, dec: -60.2, fov: 25, em: [.75, .44], cel: [.5, .22], linhas: ['Cru'], esq: .85, via: .8, cores: ['#0c1445', '#232a63', '#4b3b6e'],
      nomes: [['Pálida, Minas Gerais', 183.786, -58.749, 1], ['Acrux, São Paulo', 186.65, -63.099], ['Mimosa, Rio de Janeiro', 191.93, -59.689, 0, 1], ['Rubídea, Bahia', 187.791, -57.113], ['Intrometida, Espírito Santo', 185.34, -60.401]] },
    sirius: { ra: 101.287, dec: -16.716, fov: 44, em: [.9, .17], cel: [.8, .14], linhas: ['CMa'], brilho: .6, via: .8, cores: ['#0a1440', '#15275c', '#1d3a70'], nomes: [['Sirius', 101.287, -16.716]] },
    betelgeuse: { ra: 88.793, dec: 7.407, fov: 15, em: [.76, .5], cel: [.62, .27], linhas: [], esq: .8, disco: .35, cores: ['#0b1030', '#171a42', '#2c1f42'], nomes: [] },
    orion: { ra: 84, dec: -1, fov: 44, em: [.5, .5], cel: [.5, .4], linhas: ['Ori'], brilho: .55, via: .7, cores: ['#091438', '#122450', '#1c3560'], nomes: [] },
    centauro: { ra: 219.9, dec: -60.83, fov: 62, em: [.9, .3], cel: [.8, .2], linhas: ['Cen', 'Cru'], brilho: .6, via: .7, cores: ['#081a3a', '#0e2c4f', '#174058'], nomes: [['Alfa Centauri', 219.9, -60.83]] },
    nuvens: { ra: 60, dec: -62, fov: 60, em: [.6, .4], cel: [.5, .4], linhas: [], brilho: .5, via: .7, cores: ['#071836', '#0c2648', '#133652'], nomes: [] },
    hiades: { ra: 67.5, dec: 16.2, fov: 24, em: [.72, .3], cel: [.6, .16], linhas: ['Tau'], lente: [.74, .27, 1.1], esq: .8, cores: ['#101040', '#231f5e', '#3b2c66'], nomes: [['Aldebaran', 68.98, 16.509]] },
    centro: { ra: 266.42, dec: -29.01, fov: 52, em: [.72, .3], cel: [.5, .2], linhas: ['Sgr', 'Sco'], esq: .6, via: 1.25, cores: ['#0b0d2c', '#171a40', '#241f44'], nomes: [['Centro da Via Láctea', 266.42, -29.01]] },
    amanhecer: { ra: 285, dec: -8, fov: 70, em: [.5, .4], cel: [.5, .4], linhas: ['Aql', 'Lyr', 'Sgr'], via: .35, cores: ['#17225c', '#5a4a8c', '#ee9a78'], serra: 1, brilho: .75, esq: .7, nomes: [] },
  };
  for (const a of Object.values(ALVOS)) { a.dir = V.dir(a.ra, a.dec); a.cores = a.cores.map(hex); for (const n of a.nomes) n.dir = V.dir(n[1], n[2]); }
  const SERRA = ['#6d4a72', '#4a3560', '#2b2449', '#141633'].map(hex);
  const ALVOS_TRACO = { Ori: .5 };
  const BETEL = ALVOS.betelgeuse.dir;

  // ------------------------------------------------------------------ rolagem -> alvo
  const trechos = $$('[data-ceu]').map((el) => ({ el, alvo: ALVOS[el.dataset.ceu] }));
  let bordas = [];
  const medir = () => { bordas = trechos.slice(1).map((t) => t.el.getBoundingClientRect().top + scrollY); };
  addEventListener('resize', medir); addEventListener('load', medir); new ResizeObserver(medir).observe(document.body); medir();
  function posicao() {
    const c = scrollY + innerHeight * .5, w = innerHeight * .42;
    return bordas.reduce((u, b) => u + suave(prende((c - b + w) / (2 * w))), 0);
  }

  // ------------------------------------------------------------------ rótulos: somem quando o texto passa por cima
  const textos = $$('main h1, main h2, main h3, main p, main .figura, main .tabela, main .videos li, main .game-panel, main .espectro, main .pessoa, main .acoes, main .email');
  let caixas = [], rolou = -1;
  const forcas = new Map();
  const livre = (x, y, l) => !caixas.some((b) => x + l > b.left - 14 && x < b.right + 14 && y > b.top - 16 && y < b.bottom + 16);

  // em telas estreitas Betelgeuse sobe junto com a página, para não ficar atrás do texto
  const mesa = $('.game-stage');
  const artigo = $('.betelgeuse');
  const celular = (a, H) => a.disco ? [a.cel[0], .34 + prende(artigo.getBoundingClientRect().top / H, -1.2, .6)] : a.cel;

  let u = posicao();
  const NORTE = [0, 0, 1];
  const ceu = window.Ceu({
    tela: $('#ceu'), traco: $('#traco'),
    quadro(t, dt, { W, H }) {
      const alvo = posicao(); u += (alvo - u) * (calmo ? 1 : 1 - Math.exp(-dt * 6)); if (Math.abs(alvo - u) < .0004) u = alvo;
      const i = Math.min(trechos.length - 2, Math.floor(u)), k = suave(prende(u - i)), A = trechos[i].alvo, B = trechos[i + 1].alvo;
      const estreito = W < 861, ea = estreito ? celular(A, H) : A.em, eb = estreito ? celular(B, H) : B.em, num = (c, p) => (A[c] ?? p) + ((B[c] ?? p) - (A[c] ?? p)) * k;
      const longe = Math.acos(prende(V.dot(A.dir, B.dir), -1, 1)) / RAD;
      // o telescópio nunca fica parado: um balanço de fração de grau, lento como a rotação do céu
      const deriva = calmo ? 0 : .012, f = V.unit(V.soma(V.soma(V.mistura(A.dir, B.dir, k), [-A.dir[1], A.dir[0], 0], Math.sin(t * .06) * deriva), NORTE, Math.cos(t * .047) * deriva * .6)), fov = Math.exp(Math.log(A.fov) + Math.log(B.fov / A.fov) * k) + Math.sin(k * Math.PI) * Math.min(30, longe * .4);
      const cores = [0, 1, 2].map((n) => mix(A.cores[n], B.cores[n], k));
      const serra = num('serra', 0);
      document.documentElement.style.setProperty('--topo', cores[0].map((v) => Math.round(v * 255)).join(' '));
      if (rolou !== scrollY) { rolou = scrollY; caixas = textos.map((e) => e.getBoundingClientRect()).filter((b) => b.bottom > 0 && b.top < H); }
      const lente = estreito ? null : B.lente && k > .5 ? B.lente : A.lente && k <= .5 ? A.lente : null, balanco = Math.sin(t * .35);
      const raio = num('disco', 0) * Math.min(H, W * 1.15);
      return {
        f, u: NORTE, fov, cx: W * (ea[0] + (eb[0] - ea[0]) * k), cy: H * (ea[1] + (eb[1] - ea[1]) * k),
        topo: cores[0], meio: cores[1], base: cores[2], via: num('via', 1), brilho: num('brilho', 1) * (estreito ? .8 : 1), esq: estreito ? 0 : num('esq', 0),
        lente: lente && [W * lente[0] + balanco * W * .1, H * lente[1] + Math.cos(t * .27) * H * .05, lente[2]],
        disco: [BETEL, raio], forca: mesa.matches(':hover') ? 0 : 1,
        versao: forcas.mudou ? t : 0,
        pintar(ctx) {
          const peso = new Map();
          for (const [a, p] of [[A, 1 - k], [B, k]]) for (const l of a.linhas) peso.set(l, (peso.get(l) || 0) + p);
          for (const [l, p] of peso) if (p > .02) ceu.constelacao(l, `rgba(186,207,255,${(estreito ? .2 : .42 * (ALVOS_TRACO[l] || 1)) * p})`);
          if (!estreito) {
            ctx.font = '400 14px Sora, sans-serif'; ctx.textBaseline = 'middle'; forcas.mudou = false;
            for (const [a, p] of [[A, 1 - k], [B, k]]) for (const n of a.nomes) {
              const q = ceu.projetar(n.dir); if (!q) continue;
              const l = ctx.measureText(n[0]).width, cabe = !n[4] && q[0] + 14 + l < W - 8, x = cabe ? q[0] + 14 : q[0] - 14 - l;
              const quer = p > .7 && q[1] > 80 && livre(x, q[1], l) ? 1 : 0; let v = forcas.get(n) || 0;
              v = calmo ? quer : prende(v + Math.sign(quer - v) * dt * 4); if (Math.abs(v - quer) > .01) forcas.mudou = true; forcas.set(n, v);
              if (v > 0) { ctx.fillStyle = n[3] ? `rgba(255,180,134,${v})` : `rgba(225,233,252,${v * .85})`; ctx.fillText(n[0], x, q[1]); }
            }
          }
          if (serra > .01) { const alto = Math.min(130, H * .17); morros(ctx, W, H - alto * (1.35 * suave(serra) - .55), alto, (x) => 2.1 + x / 900, SERRA.map((c) => rgb(c)), calmo ? 0 : t, .8); }
        },
      };
    },
  });

  // ------------------------------------------------------------------ menu
  const nav = $('.topo nav'), abre = $('.abre-menu');
  const menu = (v) => { nav.classList.toggle('aberto', v); abre.setAttribute('aria-expanded', v); };
  abre.addEventListener('click', () => menu(!nav.classList.contains('aberto')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) menu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('aberto')) { menu(false); abre.focus(); } });
  addEventListener('pointerdown', (e) => { if (!e.target.closest('.topo nav')) menu(false); });
  const elos = new Map($$('.topo nav a').map((a) => [a.hash.slice(1), a]));
  const vigia = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    elos.forEach((a) => a.removeAttribute('aria-current')); elos.get(e.target.id)?.setAttribute('aria-current', 'true');
  }), { rootMargin: '-45% 0px -54% 0px' });
  $$('main > section').forEach((s) => vigia.observe(s));

  // passar pelos grupos de habilidades acende as linhas correspondentes
  const espectro = $('.espectro');
  $$('[data-grupo]').forEach((g) => {
    g.addEventListener('pointerenter', () => espectro.classList.add('grupo-ativo-' + g.dataset.grupo));
    g.addEventListener('pointerleave', () => espectro.classList.remove('grupo-ativo-' + g.dataset.grupo));
  });

  $('#copiar').addEventListener('click', async () => {
    const e = 'luiizan12@gmail.com';
    try { await navigator.clipboard.writeText(e); $('#copiado').textContent = 'E-mail copiado.'; }
    catch { $('#copiado').textContent = `Não deu para copiar. O endereço é ${e}`; }
  });

  // ------------------------------------------------------------------ figuras
  function figura(id, desenhar, anima) {
    const c = $(id), x = c.getContext('2d'); let W = 0, H = 0, visivel = false, rodando = false;
    const medida = () => {
      const d = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight;
      c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); desenhar(x, W, H, 0);
    };
    let antes = 0;
    const laco = (t) => { if (!visivel) { rodando = false; return; } desenhar(x, W, H, Math.min(.05, (t - antes) / 1000)); antes = t; requestAnimationFrame(laco); };
    if (anima && !calmo) new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel && !rodando) { rodando = true; antes = performance.now(); requestAnimationFrame(laco); } }).observe(c);
    new ResizeObserver(medida).observe(c); medida();
    return medida;
  }

  // Geodésicas nulas de Schwarzschild: em coordenadas cartesianas, a luz sente a = -(3/2) rs h² r / r⁵.
  const massa = $('#massa');
  const refaz = figura('#fig-curvatura', (x, W, H) => {
    x.clearRect(0, 0, W, H);
    const rs = (massa.value / 100) * H * .115, cx = W * .46, cy = H / 2, N = 23;
    x.lineWidth = 1.4;
    for (let i = 0; i < N; i++) {
      const b = ((i + .5) / N - .5) * H * 1.02; let px = -cx - 4, py = b, vx = 1, vy = 0, preso = false;
      x.beginPath(); x.moveTo(cx + px, cy + py);
      const h2 = (px * vy - py * vx) ** 2;
      for (let s = 0; s < 4000; s++) {
        const r = Math.hypot(px, py); if (r < rs * 1.01 && rs > 0) { preso = true; break; }
        const p = Math.max(.25, Math.min(3, r * .03)), g = -1.5 * rs * h2 / r ** 5;
        vx += g * px * p; vy += g * py * p; const v = Math.hypot(vx, vy); vx /= v; vy /= v; px += vx * p; py += vy * p;
        x.lineTo(cx + px, cy + py);
        if (px > W - cx + 6 || px < -cx - 8 || Math.abs(py) > H) break;
      }
      x.strokeStyle = preso ? 'rgba(255,150,110,.8)' : 'rgba(186,207,255,.85)'; x.stroke();
    }
    if (rs > .5) {
      x.beginPath(); x.arc(cx, cy, rs, 0, 7); x.fillStyle = '#02040c'; x.fill(); x.strokeStyle = 'rgba(255,180,134,.9)'; x.stroke();
      x.setLineDash([3, 6]); x.beginPath(); x.arc(cx, cy, rs * 1.5, 0, 7); x.strokeStyle = 'rgba(255,180,134,.55)'; x.stroke(); x.setLineDash([]);
    }
  });
  massa.addEventListener('input', refaz);

  const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 2 * Math.PI);
  const rastro = []; let foco = [0, 0];
  figura('#fig-acaso', (x, W, H, dt) => {
    const passos = rastro.length ? Math.round(dt * 90) : 1800;
    for (let i = 0; i < passos; i++) { const [a, b] = rastro[rastro.length - 1] || [0, 0]; rastro.push([a + normal(), b + normal()]); }
    if (rastro.length > 1800) rastro.splice(0, rastro.length - 1800);
    // a janela acompanha o centro do rastro, então nada limita o passeio
    const meio = [0, 1].map((k) => rastro.reduce((s, p) => s + p[k], 0) / rastro.length), z = W / 105;
    foco = dt ? foco.map((v, k) => v + (meio[k] - v) * .04) : meio;
    const px = (p) => [W / 2 + (p[0] - foco[0]) * z, H / 2 + (p[1] - foco[1]) * z];
    x.clearRect(0, 0, W, H); x.lineWidth = 1.2; x.lineJoin = 'round';
    for (let j = 0; j < 18; j++) {
      x.beginPath(); for (let i = j * 100; i <= Math.min(rastro.length - 1, j * 100 + 100); i++) x.lineTo(...px(rastro[i]));
      x.strokeStyle = `rgba(186,207,255,${.08 + .85 * (j / 17) ** 1.5})`; x.stroke();
    }
    const [a, b] = px(rastro[rastro.length - 1]), g = x.createRadialGradient(a, b, 0, a, b, 16);
    g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffb486'); g.addColorStop(1, 'rgba(255,180,134,0)'); x.fillStyle = g; x.fillRect(a - 16, b - 16, 32, 32);
  }, true);
})();
