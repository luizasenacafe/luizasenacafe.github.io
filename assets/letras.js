// Títulos animados: entram letra por letra (h1, h2) ou palavra por palavra (h3) e, depois, reagem ao cursor.
// O texto inteiro fica em aria-label; sem JavaScript ou com movimento reduzido, nada muda.
(() => {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function separar(el, porLetra) {
    const texto = el.textContent.trim(); let i = 0;
    if (el.tagName === 'SPAN') el.setAttribute('role', 'img');      // um span solto não aceita aria-label sem papel
    el.setAttribute('aria-label', texto);
    el.textContent = '';
    texto.split(/\s+/).forEach((palavra, n) => {
      if (n) el.append(' ');
      const p = document.createElement('span'); p.className = 'p'; p.setAttribute('aria-hidden', 'true');
      for (const parte of porLetra ? palavra : [palavra]) { const l = document.createElement('i'); l.textContent = parte; l.style.setProperty('--i', i++); p.append(l); }
      el.append(p);
    });
    const passo = porLetra ? Math.min(28, 1100 / i) : 60;      // títulos longos não demoram mais que os curtos
    el.style.setProperty('--passo', passo + 'ms'); el.classList.add('letras');
    return passo * i + 850;
  }

  const duracao = new Map();
  const vigia = new IntersectionObserver((es) => es.forEach(({ target: el, isIntersecting }) => {
    if (!isIntersecting) return;
    vigia.unobserve(el); el.classList.add('entrou');
    setTimeout(() => el.classList.add('pronta'), duracao.get(el));
  }), { rootMargin: '0px 0px -8% 0px' });

  const grandes = [];
  document.querySelectorAll('.marca, main h1, main h2:not(#g-title), main h3, .email').forEach((el) => {
    const porLetra = el.tagName !== 'H3';
    duracao.set(el, separar(el, porLetra)); if (porLetra) grandes.push(el); vigia.observe(el);
  });

  // as letras perto do cursor sobem e acendem
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let mx = 0, my = 0, pedido = 0; const acesas = new Set();
  const R = 110;
  function reagir() {
    pedido = 0;
    const perto = [];
    for (const el of grandes) {
      if (!el.classList.contains('pronta')) continue;
      const b = el.getBoundingClientRect();
      if (mx < b.left - R || mx > b.right + R || my < b.top - R || my > b.bottom + R) continue;
      for (const l of el.querySelectorAll('i')) {
        const c = l.getBoundingClientRect(), v = 1 - Math.hypot(mx - (c.left + c.right) / 2, my - (c.top + c.bottom) / 2) / R;
        if (v > 0) perto.push([l, v]);
      }
    }
    const agora = new Set(perto.map(([l]) => l));
    for (const l of acesas) if (!agora.has(l)) { l.style.removeProperty('--perto'); acesas.delete(l); }
    for (const [l, v] of perto) { l.style.setProperty('--perto', v.toFixed(2)); acesas.add(l); }
  }
  const pedir = () => { if (!pedido) pedido = requestAnimationFrame(reagir); };
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; pedir(); }, { passive: true });
  addEventListener('scroll', pedir, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mx = my = -1e4; pedir(); });
})();
