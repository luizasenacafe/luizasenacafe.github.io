// Página inicial: o céu verdadeiro sobre Viçosa (MG), calculado no navegador para o minuto da visita.
(() => {
  'use strict';
  const { V, RAD, calmo, morros, hex, mix, rgb } = window.Ceu;
  const $ = (s) => document.querySelector(s);
  const LAT = -20.754, LON = -42.882;           // Viçosa
  const EPS = 23.4393 * RAD;
  const sen = (g) => Math.sin(g * RAD), cos = (g) => Math.cos(g * RAD);

  // ------------------------------------------------------------------ astronomia
  const eclParaEq = ([x, y, z]) => [x, y * Math.cos(EPS) - z * Math.sin(EPS), y * Math.sin(EPS) + z * Math.cos(EPS)];
  const eqParaEcl = ([x, y, z]) => [x, y * Math.cos(EPS) + z * Math.sin(EPS), -y * Math.sin(EPS) + z * Math.cos(EPS)];
  const giraZ = ([x, y, z], g) => [x * cos(g) - y * sen(g), x * sen(g) + y * cos(g), z];
  const seculos = (ms) => (ms / 86400000 + 2440587.5 - 2451545) / 36525;
  // leva um vetor do equador da data para J2000 (precessão em longitude)
  const paraJ2000 = (v, T) => eclParaEq(giraZ(eqParaEcl(v), -1.3969 * T));

  function horizonte(ms) {
    const T = seculos(ms), tsl = 280.46061837 + 360.98564736629 * T * 36525 + LON;
    const z = paraJ2000(V.dir(tsl, LAT), T), l = paraJ2000(V.dir(tsl + 90, 0), T);
    return { zenite: z, leste: l, norte: V.cross(z, l) };
  }

  // Elementos orbitais médios do JPL (1800 a 2050): a, e, I, L, longitude do periélio, nó; e variação por século.
  const ORB = {
    'Mercúrio': [.38709927, .20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, .00000037, .00001906, -.00594749, 149472.67411175, .16047689, -.12534081],
    'Vênus': [.72333566, .00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, .0000039, -.00004107, -.0007889, 58517.81538729, .00268329, -.27769418],
    Terra: [1.00000261, .01671123, -.00001531, 100.46457166, 102.93768193, 0, .00000562, -.00004392, -.01294668, 35999.37244981, .32327364, 0],
    Marte: [1.52371034, .0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, .00001847, .00007882, -.00813131, 19140.30268499, .44441088, -.29257343],
    'Júpiter': [5.202887, .04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -.00011607, -.00013253, -.00183714, 3034.74612775, .21252668, .20469106],
    Saturno: [9.53667594, .05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -.0012506, -.00050991, .00193609, 1222.49362201, -.41897216, -.28867794],
  };
  function heliocentrico(nome, T) {
    const o = ORB[nome], [a, e, I, L, p, n] = [0, 1, 2, 3, 4, 5].map((i) => o[i] + o[i + 6] * T);
    const M = (((L - p) % 360) + 540) % 360 - 180; let E = M + e / RAD * sen(M);
    for (let i = 0; i < 6; i++) E += (M - (E - e / RAD * sen(E))) / (1 - e * cos(E));
    const x = a * (cos(E) - e), y = a * Math.sqrt(1 - e * e) * sen(E), w = p - n;
    const X = x * cos(w) - y * sen(w), Y = x * sen(w) + y * cos(w);
    return [X * cos(n) - Y * cos(I) * sen(n), X * sen(n) + Y * cos(I) * cos(n), Y * sen(I)];
  }
  function astros(ms, hz) {
    const T = seculos(ms), terra = heliocentrico('Terra', T), out = {};
    out.Sol = eclParaEq(V.unit(terra.map((v) => -v)));
    for (const n of ['Mercúrio', 'Vênus', 'Marte', 'Júpiter', 'Saturno']) out[n] = eclParaEq(V.unit(heliocentrico(n, T).map((v, i) => v - terra[i])));
    const D = 297.85 + 445267.1115 * T, M = 357.53 + 35999.0503 * T, m = 134.96 + 477198.8676 * T, F = 93.27 + 483202.0175 * T;
    const lon = 218.316 + 481267.8813 * T + 6.289 * sen(m) + 1.274 * sen(2 * D - m) + .658 * sen(2 * D) + .214 * sen(2 * m) - .186 * sen(M) - .114 * sen(2 * F);
    const lat = 5.128 * sen(F) + .281 * sen(m + F) + .278 * sen(m - F) + .173 * sen(2 * D - F);
    out.Lua = V.unit(V.soma(eclParaEq(V.dir(lon - 1.3969 * T, lat)), hz.zenite, -1 / 60.3));   // paralaxe
    return out;
  }
  window.CeuDeVicosa = { horizonte, astros };

  // ------------------------------------------------------------------ cores conforme a altura do Sol
  const PALETAS = [
    [-16, '#070f2b', '#10224d', '#24466a', '#1a3352', '#10233f', '#0a172d', '#060e1e'],
    [-9, '#0f1645', '#2b2f72', '#8a5a86', '#2f2f5e', '#1c2047', '#101534', '#090d24'],
    [-2, '#1b2a68', '#5b4b91', '#e08a6b', '#51406f', '#312c57', '#1c1f42', '#10142f'],
    [7, '#123f83', '#22609f', '#7db0c4', '#2f6076', '#1d4a5e', '#123546', '#0b2431'],
  ].map(([h, ...c]) => [h, ...c.map(hex)]);
  function paleta(alt) {
    let i = 0; while (i < PALETAS.length - 2 && alt > PALETAS[i + 1][0]) i++;
    const a = PALETAS[i], b = PALETAS[i + 1], t = Math.min(1, Math.max(0, (alt - a[0]) / (b[0] - a[0])));
    return a.slice(1).map((c, k) => mix(c, b[k + 1], t));
  }

  // ------------------------------------------------------------------ tempo e legenda
  const fuso = { timeZone: 'America/Sao_Paulo' };
  const fDia = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', ...fuso });
  const fHora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', ...fuso });
  const hora = (ms) => fHora.format(ms).replace(':', 'h');
  const controle = $('#adiantar'), saida = $('#hora'), legenda = $('#legenda');
  let adianta = 0, alvo = 0, tocou = false;
  controle.addEventListener('input', () => { alvo = +controle.value * 60000; tocou = true; if (calmo) adianta = alvo; });

  const dica = matchMedia('(hover: hover) and (pointer: fine)').matches && !calmo ? 'Arraste para olhar em volta. O cursor curva a luz como um buraco negro.' : 'Arraste para olhar em volta.';
  let ultimaLegenda = '';
  function atualizarLegenda(ms, altSol) {
    const luz = altSol > -1 ? 'É dia: as estrelas estão mesmo aí, o azul é que esconde.' : altSol > -14 ? 'Crepúsculo: as mais brilhantes já aparecem.' : 'Noite escura: é isto que se vê da serra.';
    const quando = tocou && alvo > 60000 ? `${fDia.format(ms)}, ${hora(ms)}` : `agora, ${hora(ms)}`;
    const texto = `Céu calculado para Viçosa, Minas Gerais, ${quando}. ${luz} ${dica}`;
    if (texto !== ultimaLegenda) { legenda.textContent = ultimaLegenda = texto; saida.textContent = hora(ms); controle.setAttribute('aria-valuetext', hora(ms)); }
  }

  // ------------------------------------------------------------------ olhar em volta
  let az = 8, vaz = 0, arrasta = null;             // azimute em graus, a partir do norte
  addEventListener('pointerdown', (e) => {
    if (e.target.closest('a,button,input,label') || e.button) return;
    arrasta = e.clientX; vaz = 0; document.body.classList.add('arrastando');
  });
  addEventListener('pointermove', (e) => {
    if (arrasta === null || !ceu.estado()) return;
    const d = -(e.clientX - arrasta) / ceu.estado().S / RAD; arrasta = e.clientX; az += d; vaz = d;
  });
  const solta = () => { arrasta = null; document.body.classList.remove('arrastando'); };
  addEventListener('pointerup', solta); addEventListener('pointercancel', solta);
  addEventListener('keydown', (e) => {
    if (e.target.closest('input')) return;
    const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { if (calmo) az += s * 6; else vaz += s * .8; }
  });

  // ------------------------------------------------------------------ desenho
  const CARDEAIS = [['norte', 0], ['nordeste', 45], ['leste', 90], ['sudeste', 135], ['sul', 180], ['sudoeste', 225], ['oeste', 270], ['noroeste', 315]];
  const COR_ASTRO = { 'Mercúrio': '#d8cfc4', 'Vênus': '#fff6dc', Marte: '#ff9d73', 'Júpiter': '#ffe9c9', Saturno: '#f3dca4' };
  const CENTROS = {};
  let ag, hz, pal, altSol, blocos = [], destaque = null, forca = 0;
  const medirTexto = () => { blocos = [...document.querySelectorAll('.abertura, .topo')].map((b) => b.getBoundingClientRect()); };
  addEventListener('resize', medirTexto); document.fonts?.ready.then(medirTexto); medirTexto();
  const livre = (x, y, folga = 24) => !blocos.some((b) => x > b.left - folga - 60 && x < b.right + folga && y > b.top - folga && y < b.bottom + folga);

  const ceu = window.Ceu({
    tela: $('#ceu'), traco: $('#traco'),
    quadro(t, dt, { W, H }) {
      if (arrasta === null) { az += vaz; vaz *= Math.exp(-dt * 4); if (Math.abs(vaz) < .001) vaz = 0; }
      adianta += (alvo - adianta) * (calmo ? 1 : 1 - Math.exp(-dt * 6)); if (Math.abs(alvo - adianta) < 500) adianta = alvo;
      const ms = Date.now() + adianta;
      hz = horizonte(ms); ag = astros(ms, hz);
      altSol = Math.asin(V.dot(ag.Sol, hz.zenite)) / RAD; pal = paleta(altSol); atualizarLegenda(ms, altSol);
      const retrato = W < H, passo = retrato ? 30 : 25, fov = retrato ? 86 : 78;
      const lado = V.soma(hz.norte.map((v) => v * cos(az)), hz.leste, sen(az));
      const f = V.unit(V.soma(lado.map((v) => v * cos(passo)), hz.zenite, sen(passo)));
      const S = (H / 2) / Math.tan(fov * RAD / 4), chao = H * (retrato ? .75 : .83);
      const dia = Math.min(1, Math.max(0, (altSol + 12) / 18));
      document.documentElement.style.setProperty('--topo', pal[0].map((v) => Math.round(v * 255)).join(' '));
      return {
        f, u: hz.zenite, fov, cx: W / 2, cy: chao - S * Math.tan(passo * RAD / 2),
        topo: pal[0], meio: pal[1], base: pal[2], via: 1 - dia * .85, brilho: 1 - dia * .35,
        lente: null, versao: Math.floor(ms / 20000), pintar: (ctx) => pintar(ctx, W, H, chao, S, dt),
      };
    },
  });

  function nome(ctx, texto, x, y, cor) { ctx.fillStyle = cor; ctx.fillText(texto, x, y); }

  function pintar(ctx, W, H, chao, S, dt) {
    const { lente, projetar, constelacao, pontosDe } = ceu;
    const alto = Math.min(110, H * .13), px = Math.min(18, Math.max(15, W / 85));
    ctx.font = `400 ${px * .82}px Sora, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';

    // Sol e Lua
    const sol = projetar(ag.Sol);
    if (sol && altSol > -8) {
      const g = ctx.createRadialGradient(sol[0], sol[1], 0, sol[0], sol[1], 230);
      g.addColorStop(0, 'rgba(255,250,232,.95)'); g.addColorStop(.09, 'rgba(255,240,205,.75)'); g.addColorStop(.3, 'rgba(255,214,160,.20)'); g.addColorStop(1, 'rgba(255,200,150,0)');
      ctx.fillStyle = g; ctx.fillRect(sol[0] - 230, sol[1] - 230, 460, 460);
    }

    // constelações: todas quase invisíveis; a mais próxima do cursor acende e diz o nome
    const foco = lente.mouse ? [lente.x, lente.y] : [W * (W < H ? .5 : .74), H * (W < H ? .16 : .36)];
    let melhor = null, dm = Math.max(150, W * .13);
    for (const id in window.CEU_DADOS.constelacoes) {
      const c = CENTROS[id] ||= V.unit(pontosDe(id).flat().reduce((a, p) => V.soma(a, p), [0, 0, 0]));
      if (V.dot(c, hz.zenite) < .02) continue;
      const p = projetar(c); if (!p) continue;
      const d = Math.hypot(p[0] - foco[0], p[1] - foco[1]); if (d < dm) { dm = d; melhor = id; }
      if (p[0] > -300 && p[0] < W + 300 && p[1] > -300) constelacao(id, 'rgba(186,205,255,.13)');
    }
    if (melhor !== destaque) { destaque = melhor; forca = 0; }
    forca = calmo ? 1 : Math.min(1, forca + dt * 3);
    if (destaque) {
      constelacao(destaque, `rgba(214,226,255,${.62 * forca})`);
      const ps = pontosDe(destaque).flat().map(projetar).filter(Boolean);
      const x = Math.max(...ps.map((p) => p[0])) + 12, y = ps.reduce((a, p) => a + p[1], 0) / ps.length;
      if (x < W - 40 && y < chao - alto && livre(x, y)) nome(ctx, window.CEU_DADOS.constelacoes[destaque][0], Math.min(x, W - 170), y, `rgba(233,239,255,${forca})`);
    }

    for (const n in COR_ASTRO) {
      const p = projetar(ag[n]); if (!p || V.dot(ag[n], hz.zenite) < 0) continue;
      ctx.beginPath(); ctx.arc(p[0], p[1], n === 'Vênus' || n === 'Júpiter' ? 3.6 : 2.6, 0, 7); ctx.fillStyle = COR_ASTRO[n]; ctx.fill();
      if (livre(p[0], p[1])) nome(ctx, n, p[0] + 11, p[1], COR_ASTRO[n]);
    }
    const lua = projetar(ag.Lua);
    if (lua && V.dot(ag.Lua, hz.zenite) > -.02) {
      const R = 11, fase = -V.dot(ag.Lua, ag.Sol);                               // -1 nova, 1 cheia
      const s = V.soma(ag.Sol, ag.Lua, -V.dot(ag.Sol, ag.Lua)), e = ceu.estado();
      const g = Math.atan2(-V.dot(s, e.u), V.dot(s, e.r));                       // lado iluminado aponta para o Sol
      ctx.save(); ctx.translate(lua[0], lua[1]); ctx.rotate(g);
      ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = 'rgba(150,165,205,.22)'; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2); ctx.ellipse(0, 0, R * Math.abs(fase), R, 0, Math.PI / 2, -Math.PI / 2, fase < 0);
      ctx.fillStyle = '#f7f1e1'; ctx.shadowColor = 'rgba(247,241,225,.7)'; ctx.shadowBlur = 22; ctx.fill(); ctx.restore();
      if (livre(lua[0], lua[1])) nome(ctx, 'Lua', lua[0] + 19, lua[1], '#f7f1e1');
    }

    morros(ctx, W, chao, alto, (x) => az * RAD + 2 * Math.atan((x - W / 2) / S), pal.slice(3).map((c) => rgb(c)), calmo ? 0 : performance.now() / 1000, Math.min(1, Math.max(0, (2 - altSol) / 8)));
    ctx.textAlign = 'center';
    for (const [n, a] of CARDEAIS) {
      const d = ((a - az + 540) % 360 + 360) % 360 - 180; if (Math.abs(d) > 120) continue;
      const x = W / 2 + Math.tan(d * RAD / 2) * S; if (x > 40 && x < W - 40) nome(ctx, n, x, chao + alto * (W < H ? .16 : .3), 'rgba(233,239,255,.78)');
    }
  }
})();
