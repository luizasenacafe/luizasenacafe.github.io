// O céu do portfólio.
//
// Desenha, em WebGL e sem bibliotecas, as 5.044 estrelas visíveis a olho nu nas posições reais
// (ceu-dados.js), a Via Láctea (via-lactea.webp) e uma lente gravitacional que segue o cursor.
// As duas páginas usam este arquivo: elas dizem para onde olhar, ele desenha.
//
// Convenções: direções são vetores unitários no sistema equatorial J2000
// (x aponta para o equinócio, z para o polo norte celeste). Telas usam pixels CSS, y para baixo.
(() => {
  'use strict';
  const RAD = Math.PI / 180;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------------ vetores
  const V = {
    dir: (ra, dec) => {
      const a = ra * RAD, d = dec * RAD, c = Math.cos(d);
      return [c * Math.cos(a), c * Math.sin(a), Math.sin(d)];
    },
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    soma: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
    unit: (a) => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; },
    mistura: (a, b, t) => V.unit([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]),
  };

  // ------------------------------------------------------------------ shaders
  const ALTA = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';

  const FUNDO_V = 'attribute vec2 q; void main(){ gl_Position = vec4(q, 0., 1.); }';
  // Para cada pixel, desfaz o desvio da lente e pergunta de que ponto do céu veio aquela luz.
  const FUNDO_F = ALTA + `
    uniform vec2 uTela, uCentro; uniform float uDpr, uS, uVia, uEsq, uT;
    uniform vec3 uLente; uniform mat3 uCam;
    uniform vec3 uTopo, uMeio, uBase; uniform sampler2D uTex;
    float ruido(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float h3(vec3 a){ a = fract(a * .3183099 + .1); a *= 17.; return fract(a.x * a.y * a.z * (a.x + a.y + a.z)); }
    float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
      return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
    void main(){
      vec2 p = vec2(gl_FragCoord.x, uTela.y * uDpr - gl_FragCoord.y) / uDpr;
      float h = p.y / uTela.y, sombra = 1.;
      if (uLente.z > 1.) {
        vec2 d = p - uLente.xy; float r = max(length(d), .5);
        p = uLente.xy + d * (1. - uLente.z * uLente.z / (r * r));   // equação da lente: b = t - E*E/t
        sombra = smoothstep(.30, .37, r / uLente.z);
      }
      vec2 e = (p - uCentro) / uS; e.y = -e.y;
      float r2 = dot(e, e);
      vec3 c = vec3(2. * e, 1. - r2) / (1. + r2);                   // projeção estereográfica inversa
      vec3 s = c * uCam;                                            // câmera -> equatorial
      vec2 uv = vec2(atan(s.y, s.x) / 6.2831853, .5 - asin(clamp(s.z, -1., 1.)) / 3.14159265);
      float m = texture2D(uTex, uv).r;
      vec3 cor = h < .55 ? mix(uTopo, uMeio, smoothstep(0., .55, h)) : mix(uMeio, uBase, smoothstep(.55, 1., h));
      float peso = uVia * (1. - uEsq * .7 * smoothstep(.75, .4, gl_FragCoord.x / uDpr / uTela.x));
      if (m * peso > .015) {
        // nuvens de estrelas, faixas de poeira e regiões rosadas de hidrogênio, em movimento bem lento
        float g = n3(s * 7. + uT * .012);
        float fino = n3(s * 19. + g * 2.4 - uT * .02) * .6 + n3(s * 43. + g * 3.) * .28 + n3(s * 97.) * .12;
        float poeira = smoothstep(.34, .66, g * .5 + fino * .5);
        vec3 gas = m * vec3(.13, .15, .22) + m * m * vec3(.23, .17, .12);
        gas *= .42 + 1.05 * poeira;
        gas += m * m * smoothstep(.56, .82, fino) * smoothstep(.45, .8, g) * vec3(.34, .07, .15);
        cor += peso * gas;
      }
      // luminescência do ar: um véu esverdeado que ondula perto do horizonte
      float veu = smoothstep(.45, .8, h) * smoothstep(1.05, .82, h);
      cor += uVia * veu * vec3(.012, .034, .024) * (.6 + .4 * sin(p.x * .006 + uT * .16 + 2. * sin(p.x * .0021 - uT * .07)));
      cor = cor * sombra + (ruido(gl_FragCoord.xy) - .5) / 200.;
      gl_FragColor = vec4(cor, 1.);
    }`;

  // Cada estrela é desenhada duas vezes: uma lente pontual produz duas imagens da mesma fonte.
  const EST_V = `
    attribute vec3 aDir; attribute vec2 aMag;
    uniform mat3 uCam; uniform vec2 uTela, uCentro; uniform float uDpr, uS, uLado, uT, uBrilho, uZoom, uEsq;
    uniform vec3 uLente; varying vec3 vCor; varying float vA, vK;
    vec3 corBV(float b){
      vec3 az = vec3(.62, .75, 1.), br = vec3(1., .98, .95), am = vec3(1., .87, .64), la = vec3(1., .67, .42);
      return b < .15 ? mix(az, br, smoothstep(-.3, .15, b)) : b < .8 ? mix(br, am, (b - .15) / .65) : mix(am, la, clamp((b - .8) / .9, 0., 1.));
    }
    void main(){
      vec3 v = uCam * aDir; gl_Position = vec4(2., 2., 0., 1.); gl_PointSize = 1.; vA = 0.; vK = 0.; vCor = vec3(1.);
      if (v.z < -.55) return;
      vec2 p = uCentro + vec2(v.x, -v.y) / (1. + v.z) * uS;
      float ganho = 1.;
      if (uLente.z > 1.) {
        vec2 d = p - uLente.xy; float b = max(length(d), .01), E = uLente.z, u = max(b / E, .04);
        float raiz = sqrt(b * b + 4. * E * E), r = (b + uLado * raiz) * .5;
        p = uLente.xy + d / b * r;
        ganho = .5 * ((u * u + 2.) / (u * sqrt(u * u + 4.)) + uLado);     // ampliação de cada imagem
        ganho = min(ganho, 5.) * smoothstep(.30, .38, abs(r) / E);
      } else if (uLado < 0.) return;
      if (ganho < .01) return;
      float m = aMag.x - 2.5 * log(ganho) / 2.302585 - uZoom;
      float k = clamp((6.4 - m) / 7.6, 0., 1.);
      float fase = uT * (1.5 + fract(aDir.x * 91.) * 2.5) + aDir.y * 400.;
      float baixa = smoothstep(.25, .95, p.y / uTela.y);                  // perto do horizonte há mais ar, e a estrela treme mais
      float cintila = 1. + (.13 + .2 * baixa) * (sin(fase) * .6 + sin(fase * 2.7 + 1.3) * .4);
      vA = clamp(.16 + k * 1.7, 0., 1.) * min(k * 9., 1.) * uBrilho * cintila;
      vA *= 1. - uEsq * smoothstep(.62, .46, p.x / uTela.x);              // mais calmo atrás do texto
      vCor = corBV(aMag.y) * (1. + (.05 + .14 * baixa) * vec3(sin(fase * 1.9), sin(fase * 1.9 + 2.1), sin(fase * 1.9 + 4.2)));
      vK = smoothstep(.45, .85, k);
      gl_PointSize = (5.2 + 6. * k + 38. * k * k * k) * uDpr;
      gl_Position = vec4(p.x / uTela.x * 2. - 1., 1. - p.y / uTela.y * 2., 0., 1.);
    }`;
  const EST_F = `precision mediump float; varying vec3 vCor; varying float vA, vK;
    void main(){
      vec2 q = abs(gl_PointCoord - .5) * 2.; float r = length(q); if (r > 1.) discard;
      float nucleo = smoothstep(.36, .12, r), halo = pow(1. - r, 3.) * .42;
      // raios de difração, como os que o espelho de um telescópio faz nas estrelas mais fortes
      halo += vK * .5 * (exp(-q.x * 34.) + exp(-q.y * 34.)) * pow(1. - r, 2.);
      gl_FragColor = vec4(mix(vCor, vec3(1.), nucleo * .55) * (nucleo + halo) * vA, 0.);
    }`;

  // Betelgeuse: supergigante com poucas células de convecção enormes e borda escurecida.
  const SOL_V = 'attribute vec2 q; uniform vec2 uTela; uniform vec3 uPos; varying vec2 p; void main(){ p = q * 1.7; vec2 s = uPos.xy + p * uPos.z; gl_Position = vec4(s.x / uTela.x * 2. - 1., 1. - s.y / uTela.y * 2., 0., 1.); }';
  const SOL_F = ALTA + `varying vec2 p; uniform float uT;
    float h(vec3 a){ a = fract(a * .3183099 + .1); a *= 17.; return fract(a.x * a.y * a.z * (a.x + a.y + a.z)); }
    float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
      return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float fb(vec3 x){ return n(x) * .52 + n(x * 2.1 + 3.) * .27 + n(x * 4.3 + 7.) * .14 + n(x * 9. + 1.) * .07; }
    void main(){
      float ang = atan(p.y, p.x);
      float raio = 1. + .035 * (n(vec3(cos(ang) * 1.6, sin(ang) * 1.6, uT * .03)) - .5);
      float d = length(p) / raio; vec3 cor = vec3(0.); float a = 0.;
      float mu = sqrt(max(0., 1. - d * d));
      vec3 s = vec3(p, mu); float g = uT * .012; s.xz = mat2(cos(g), -sin(g), sin(g), cos(g)) * s.xz;
      vec3 w = vec3(fb(s * 2.4 + uT * .015), fb(s * 2.4 + 9.), fb(s * 2.4 + 21.));
      float c = fb(s * 2.7 + w * 1.1 + uT * .02);
      float t = smoothstep(.18, .82, c) * (.28 + .82 * pow(mu, .7)) + .12 * mu;
      vec3 sup = mix(vec3(.50, .09, .035), vec3(.95, .36, .12), smoothstep(0., .55, t));
      sup = mix(sup, vec3(1., .78, .50), smoothstep(.45, 1.1, t));
      a = smoothstep(1.004, .985, d); cor = sup * a;
      float fora = max(d - .97, 0.), some = smoothstep(1.7, 1.15, length(p));
      cor += (1. - a) * some * (vec3(.75, .22, .07) * exp(-fora * 9.) * .7 + vec3(.5, .13, .06) * exp(-fora * 3.) * .22);
      gl_FragColor = vec4(cor, a);
    }`;

  // ------------------------------------------------------------------ motor
  function Ceu({ tela, traco, quadro }) {
    const ctx = traco.getContext('2d');
    let gl = null;
    try { gl = tela.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' }); } catch (e) { /* sem WebGL */ }
    let W = 1, H = 1, dpr = 1, prog = null, pronto = 0, teto = 2, lentos = 0;

    const dados = window.CEU_DADOS;
    const bruto = atob(dados.estrelas), N = bruto.length / 6;
    const vert = new Float32Array(N * 5);
    for (let i = 0; i < N; i++) {
      const b = (k) => bruto.charCodeAt(i * 6 + k);
      let dec = b(2) | (b(3) << 8); if (dec > 32767) dec -= 65536;
      vert.set(V.dir((b(0) | (b(1) << 8)) / 65535 * 360, dec / 32767 * 90), i * 5);
      vert[i * 5 + 3] = b(4) / 255 * 7.7 - 1.6;
      vert[i * 5 + 4] = b(5) / 255 * 2.5 - .4;
    }

    function programa(v, f, attrs) {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([tipo, fonte]) => {
        const s = gl.createShader(tipo); gl.shaderSource(s, fonte); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      });
      attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const nome = gl.getActiveUniform(p, i).name; u[nome] = gl.getUniformLocation(p, nome); }
      return { p, u };
    }
    let bQuad, bEst;
    function montar() {
      prog = { fundo: programa(FUNDO_V, FUNDO_F, ['q']), est: programa(EST_V, EST_F, ['aDir', 'aMag']), sol: programa(SOL_V, SOL_F, ['q']) };
      bQuad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bQuad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      bEst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bEst);
      gl.bufferData(gl.ARRAY_BUFFER, vert, gl.STATIC_DRAW);
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
      const img = new Image();
      img.onload = () => {
        if (!gl || gl.isContextLost()) return;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        sujo = true;
      };
      img.src = 'assets/via-lactea.webp';
    }
    if (gl) {
      try { montar(); } catch (e) { console.warn('Céu sem WebGL:', e); gl = null; }
      tela.addEventListener('webglcontextlost', (e) => e.preventDefault());
      tela.addEventListener('webglcontextrestored', () => { montar(); sujo = true; });
    }
    if (!gl) document.documentElement.classList.add('sem-webgl');

    let sujo = true;
    function medir() {
      W = traco.clientWidth || innerWidth; H = traco.clientHeight || innerHeight;
      dpr = Math.min(devicePixelRatio || 1, teto);
      for (const c of [tela, traco]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      sujo = true;
    }
    addEventListener('resize', medir); medir();

    // ---------------------------------------------------------------- lente
    const lente = { x: W * .5, y: H * .5, E: 0, ax: W * .5, ay: H * .5, aE: 0, mouse: false };
    const raioE = () => Math.min(92, Math.max(46, Math.min(W, H) * .1));
    if (!calmo) {
      const segue = (e) => {
        if (!lente.mouse && lente.E < 2) { lente.x = e.clientX; lente.y = e.clientY; }
        lente.ax = e.clientX; lente.ay = e.clientY; lente.mouse = true;
      };
      addEventListener('pointermove', segue, { passive: true });
      addEventListener('pointerdown', segue, { passive: true });
      const solta = (e) => { if (e.pointerType !== 'mouse') lente.mouse = false; };
      addEventListener('pointerup', solta); addEventListener('pointercancel', solta);
      document.documentElement.addEventListener('pointerleave', () => { lente.mouse = false; });
    }

    // ---------------------------------------------------------------- projeção (a mesma conta do shader)
    let est = null;
    function projetar(d) {
      const { r, u, f, S, cx, cy } = est, z = V.dot(d, f);
      if (z < -.5) return null;
      let x = cx + V.dot(d, r) / (1 + z) * S, y = cy - V.dot(d, u) / (1 + z) * S;
      if (lente.E > 1) {
        const dx = x - lente.x, dy = y - lente.y, b = Math.hypot(dx, dy) || .01;
        const k = (b + Math.sqrt(b * b + 4 * lente.E * lente.E)) / 2 / b;
        x = lente.x + dx * k; y = lente.y + dy * k;
      }
      return [x, y];
    }
    // linhas de uma constelação, subdivididas para que a lente também as curve
    const cacheLinhas = {};
    function pontosDe(id) {
      if (cacheLinhas[id]) return cacheLinhas[id];
      return (cacheLinhas[id] = dados.constelacoes[id][1].map((l) => {
        const out = [];
        for (let i = 0; i + 3 < l.length; i += 2) {
          const a = V.dir(l[i], l[i + 1]), b = V.dir(l[i + 2], l[i + 3]);
          for (let k = 0; k < 12; k++) out.push(V.mistura(a, b, k / 12));
          if (i + 5 >= l.length) out.push(b);
        }
        return out;
      }));
    }
    function constelacao(id, cor) {
      ctx.strokeStyle = cor; ctx.lineWidth = 1; ctx.beginPath();
      for (const l of pontosDe(id)) {
        let antes = null;
        for (const d of l) {
          const p = projetar(d);
          if (p && antes && Math.hypot(p[0] - antes[0], p[1] - antes[1]) < 160) ctx.lineTo(p[0], p[1]); else if (p) ctx.moveTo(p[0], p[1]);
          antes = p;
        }
      }
      ctx.stroke();
    }

    // ---------------------------------------------------------------- meteoros: um de cada vez, a intervalos sorteados
    let meteoro = null, proximo = 2.5;
    function cair(t, forca) {
      if (calmo) return false;
      if (!meteoro && t > proximo) {
        const lado = Math.random() < .5 ? -1 : 1, ang = (18 + Math.random() * 34) * RAD;
        if (forca > .45) meteoro = { t0: t, dura: .7 + Math.random() * .7, x: W * (.5 - lado * (.05 + Math.random() * .4)), y: H * (.04 + Math.random() * .3), dx: Math.cos(ang) * lado, dy: Math.sin(ang), l: Math.min(W, H) * (.3 + Math.random() * .4), brilho: .55 + Math.random() * .45 };
        proximo = t + 4 + Math.random() * 7;
      }
      return !!meteoro;
    }
    function riscar(t) {
      const m = meteoro, k = (t - m.t0) / m.dura; if (k >= 1) { meteoro = null; sujo = true; return; }
      const ate = 1 - (1 - k) ** 1.6, de = Math.max(0, ate - .42), luz = Math.sin(Math.PI * Math.min(1, k * 1.05)) * m.brilho;
      const p = (q) => [m.x + m.dx * m.l * q, m.y + m.dy * m.l * q], [ax, ay] = p(de), [bx, by] = p(ate);
      const g = ctx.createLinearGradient(ax, ay, bx, by);
      g.addColorStop(0, 'rgba(120,220,190,0)'); g.addColorStop(.6, `rgba(150,230,215,${.35 * luz})`); g.addColorStop(1, `rgba(255,250,235,${luz})`);
      ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = 1.9; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      const h = ctx.createRadialGradient(bx, by, 0, bx, by, 11); h.addColorStop(0, `rgba(255,252,240,${luz})`); h.addColorStop(1, 'rgba(180,235,220,0)');
      ctx.fillStyle = h; ctx.fillRect(bx - 11, by - 11, 22, 22); ctx.lineCap = 'butt';
    }

    // ---------------------------------------------------------------- laço
    let t0 = 0, ultimo = 0, chave = '';
    function desenhar(t) {
      requestAnimationFrame(desenhar);
      const cru = t - t0, dt = Math.min(.4, cru / 1000 || .016); t0 = t;
      // computador sofrendo (e não aba em segundo plano): desenha com menos pixels
      if (cru > 34 && cru < 250) lentos++; else lentos = Math.max(0, lentos - 1);
      if (lentos > 45 && dpr > .75) { teto = Math.max(.75, dpr * .7); lentos = 0; medir(); }
      const e = quadro(t / 1000, dt, { W, H });
      const f = e.f, r = V.unit(V.cross(f, e.u)), u = V.cross(r, f);
      const S = (H / 2) / Math.tan(e.fov * RAD / 4);
      est = { f, r, u, S, cx: e.cx, cy: e.cy };

      const auto = e.lente && !calmo;
      if (!lente.mouse && auto) { lente.ax = e.lente[0]; lente.ay = e.lente[1]; if (lente.E < 2) { lente.x = lente.ax; lente.y = lente.ay; } }
      lente.aE = calmo ? 0 : lente.mouse ? raioE() * (e.forca ?? 1) : auto ? raioE() * e.lente[2] : 0;
      const k = 1 - Math.exp(-dt * 9);
      lente.x += (lente.ax - lente.x) * k; lente.y += (lente.ay - lente.y) * k; lente.E += (lente.aE - lente.E) * (1 - Math.exp(-dt * 4));

      // parado, o céu só cintila: 20 quadros por segundo bastam. Com movimento reduzido, só redesenha se algo mudou.
      const nova = [...f, S, e.cx, e.cy, e.disco ? e.disco[1] : 0, lente.x, lente.y, lente.E, ...e.topo].map((v) => v.toFixed(3)).join() + (e.versao || '');
      const caindo = cair(t / 1000, e.brilho);
      if (!sujo && !caindo && nova === chave && (calmo || t - ultimo < 48)) return;
      if (nova !== chave || sujo) { chave = nova; } sujo = false; ultimo = t;

      if (gl && !gl.isContextLost()) {
        const cam = new Float32Array([r[0], u[0], f[0], r[1], u[1], f[1], r[2], u[2], f[2]]);
        const T = calmo ? 0 : t / 1000 % 3600;
        gl.viewport(0, 0, tela.width, tela.height);
        const comum = (p) => {
          gl.useProgram(p.p);
          gl.uniform2f(p.u.uTela, W, H); gl.uniform2f(p.u.uCentro, e.cx, e.cy);
          gl.uniform1f(p.u.uDpr, dpr); gl.uniform1f(p.u.uEsq, e.esq || 0); gl.uniform1f(p.u.uS, S);
          gl.uniform3f(p.u.uLente, lente.x, lente.y, lente.E); gl.uniformMatrix3fv(p.u.uCam, false, cam);
        };
        gl.disable(gl.BLEND); gl.disableVertexAttribArray(1); gl.enableVertexAttribArray(0);
        comum(prog.fundo);
        gl.uniform3fv(prog.fundo.u.uTopo, e.topo); gl.uniform3fv(prog.fundo.u.uMeio, e.meio); gl.uniform3fv(prog.fundo.u.uBase, e.base);
        gl.uniform1f(prog.fundo.u.uVia, e.via); gl.uniform1f(prog.fundo.u.uT, T);
        gl.bindBuffer(gl.ARRAY_BUFFER, bQuad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        comum(prog.est); gl.enableVertexAttribArray(1);
        gl.uniform1f(prog.est.u.uT, T); gl.uniform1f(prog.est.u.uBrilho, e.brilho);
        gl.uniform1f(prog.est.u.uZoom, Math.max(0, Math.log2(80 / e.fov)) * .55);
        gl.bindBuffer(gl.ARRAY_BUFFER, bEst);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
        for (const lado of lente.E > 1 ? [1, -1] : [1]) { gl.uniform1f(prog.est.u.uLado, lado); gl.drawArrays(gl.POINTS, 0, N); }

        if (e.disco && e.disco[1] > 1.5) {
          const guarda = lente.E; lente.E = 0; const p = projetar(e.disco[0]); lente.E = guarda;
          if (p) {
            gl.disableVertexAttribArray(1); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.useProgram(prog.sol.p); gl.uniform2f(prog.sol.u.uTela, W, H); gl.uniform1f(prog.sol.u.uT, T);
            gl.uniform3f(prog.sol.u.uPos, p[0], p[1], e.disco[1]);
            gl.bindBuffer(gl.ARRAY_BUFFER, bQuad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      if (meteoro) riscar(t / 1000);
      if (e.pintar) e.pintar(ctx);
      if (!pronto) { pronto = 1; document.documentElement.classList.add('ceu-pronto'); }
    }
    requestAnimationFrame(desenhar);
    return { projetar, constelacao, pontosDe, lente, estado: () => est, redesenhar: () => { sujo = true; } };
  }

  // Mar de morros: colinas arredondadas ("meia laranja"), periódicas ao longo de 360 graus.
  // ang(x) diz que direção do horizonte está na coluna x da tela.
  const CAMADAS = [[7, 13, 23, .3], [9, 17, 31, 1.9], [6, 14, 27, 4.1], [5, 11, 19, 2.6]];
  // t anima a névoa nos vales; luz (0 a 1) acende as casas.
  const acaso = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  function morros(ctx, W, base, alto, ang, cores, t = 0, luz = 0) {
    CAMADAS.forEach(([a, b, c, f], i) => {
      const casas = []; let celula = null;
      ctx.beginPath(); ctx.moveTo(-2, base + alto * 3);
      for (let x = -2; x <= W + 6; x += 5) {
        const q = ang(x) / 2;
        const h = .52 * Math.abs(Math.sin(a * q + f)) + .31 * Math.abs(Math.sin(b * q + f * 2)) + .17 * Math.abs(Math.sin(c * q + f * 3));
        const y = base + alto * (i * .27) - h * alto * (.62 - i * .05);
        ctx.lineTo(x, y);
        const n = Math.floor(q * 190); if (luz > .02 && i && celula !== null && n !== celula && acaso(n + i * 991) > .55 + .4 * acaso(Math.floor(n / 9) + i * 57)) casas.push([x, y + alto * (.07 + .16 * acaso(n * 3 + i)), n]);
        celula = n;
      }
      ctx.lineTo(W + 6, base + alto * 3); ctx.closePath(); ctx.fillStyle = cores[i]; ctx.fill();
      for (const [x, y, n] of casas) {
        const v = luz * (.5 + .4 * acaso(n * 7)) * (1 + .22 * Math.sin(t * (1 + 2 * acaso(n)) + n));
        ctx.fillStyle = `rgba(255,196,120,${(v * .09).toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill();
        ctx.fillStyle = `rgba(255,222,170,${Math.min(1, v).toFixed(3)})`; ctx.fillRect(x - .8, y - .8, 1.6, 1.6);
      }
      if (i > 2) return;
      // névoa: manchas largas e baixas que correm pelo vale, cada camada na sua velocidade
      for (let j = 0; j < 4; j++) {
        const L = W * .3 + 160, volta = W + 2 * L, x = ((j * volta / 4 + i * 211 + t * (5 + i * 3)) % volta) - L, y = base + alto * (i * .27 + .12);
        ctx.save(); ctx.translate(x, y); ctx.scale(L, alto * .3);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(196,210,240,.13)'); g.addColorStop(1, 'rgba(196,210,240,0)');
        ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
      }
    });
  }

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rgb = (c, a = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join()},${a})`;
  window.Ceu = Object.assign(Ceu, { V, RAD, calmo, morros, hex, mix, rgb });
})();
