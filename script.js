(() => {
  /* ---------- Onda de partículas ---------- */
  const cv = document.getElementById('field');
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, DPR = 1, mx = 0, my = 0, tmx = 0, tmy = 0;
  const COLS = 150, ROWS = 64;

  function size() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const r = cv.getBoundingClientRect();
    W = r.width; H = r.height;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  addEventListener('resize', size);
  let px = -9999, py = -9999, pPow = 0;
  addEventListener('pointermove', e => { tmx = (e.clientX / innerWidth - .5); tmy = (e.clientY / innerHeight - .5); const rr = cv.getBoundingClientRect(); px = e.clientX - rr.left; py = e.clientY - rr.top; });
  cv.parentElement.addEventListener('pointerleave', () => { px = py = -9999; });

  function height(x, z, t) {
    return Math.sin(x * 2.1 + t * .55) * .16
         + Math.sin(z * 3.3 - t * .4 + x * 1.2) * .11
         + Math.sin((x + z) * 4.6 + t * .8) * .045
         + Math.cos(x * 1.1 - z * 2.0 + t * .3) * .08;
  }

  function frame(ms) {
    const t = ms / 1000;
    mx += (tmx - mx) * .04; my += (tmy - my) * .04;
    ctx.clearRect(0, 0, W, H);
    const narrow = W < 640;
    const cx = W / 2, cy = H * (narrow ? .80 : .79);
    const scale = Math.min(W * (narrow ? .85 : .40), 620);
    const rotY = Math.sin(t * .08) * .12 + mx * .25;
    const tilt = .42 + my * .12;
    const cR = Math.cos(rotY), sR = Math.sin(rotY), cT = Math.cos(tilt), sT = Math.sin(tilt);
    const cam = 3.2;

    for (let j = 0; j < ROWS; j++) {
      const z0 = (j / (ROWS - 1) - .5) * 1.25;
      for (let i = 0; i < COLS; i++) {
        const x0 = (i / (COLS - 1) - .5) * 2.4;
        // envelope: borda orgânica, mais larga no centro
        const ex = x0 / 1.2, ez = z0 / .62;
        const edge = 1 - (ex * ex * .9 + ez * ez);
        if (edge <= 0) continue;
        let y0 = height(x0, z0, t) * (0.6 + edge * .6);
        // rotação Y
        let x = x0 * cR - z0 * sR, z = x0 * sR + z0 * cR, y = y0;
        // inclinação X
        const y2 = y * cT - z * sT, z2 = y * sT + z * cT;
        const p = cam / (cam + z2 + 1.2);
        let sx = cx + x * scale * p, sy = cy - y2 * scale * p;
        // empurra os pontos perto do cursor
        const ddx = sx - px, ddy = sy - py, d2 = ddx * ddx + ddy * ddy;
        let hot = 0;
        if (d2 < 16900) { const d = Math.sqrt(d2) || 1, f = 1 - d / 130; hot = f; sx += ddx / d * f * f * 46; sy += ddy / d * f * f * 46; }
        const depth = Math.min(1, Math.max(0, p - .55) * 2.2);
        // brilho pelas cristas
        const crest = Math.max(0, y0 * 3.2 + .35);
        let a = Math.min(1, edge * 1.6) * (.18 + depth * .55 + crest * .35);
        if (a < .03) continue;
        const r = (.45 + depth * .9) * (narrow ? .85 : 1);
        // vermelho nas cristas mais altas
        if (hot > .15) ctx.fillStyle = `rgba(240,70,62,${Math.min(1, a + hot)})`;
        else if (y0 > .19) ctx.fillStyle = `rgba(232,58,52,${Math.min(1, a * 1.2)})`;
        else ctx.fillStyle = `rgba(244,241,240,${a})`;
        ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      }
    }
    if (!reduce) requestAnimationFrame(frame);
  }
  size();
  requestAnimationFrame(frame);

  /* ---------- Cenas de partículas: camadas e símbolo da Space ---------- */
  // mesma linguagem da onda do topo: pontos projetados em 3D, cursor empurra, cristas em vermelho
  function scene(el, draw) {
    const c = el.getContext('2d'), ptr = { x: -9999, y: -9999 };
    let w = 0, h = 0, on = false, raf = 0;
    function fit() {
      const d = Math.min(devicePixelRatio || 1, 2), r = el.getBoundingClientRect();
      w = r.width; h = r.height;
      el.width = Math.round(w * d); el.height = Math.round(h * d);
      c.setTransform(d, 0, 0, d, 0, 0);
    }
    function loop(ms) {
      c.clearRect(0, 0, w, h);
      draw(c, w, h, ms / 1000, ptr);
      if (on && !reduce) raf = requestAnimationFrame(loop);
    }
    addEventListener('resize', fit);
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; });
    el.addEventListener('pointerleave', () => { ptr.x = ptr.y = -9999; });
    // só anima enquanto está na tela
    new IntersectionObserver(([en]) => {
      on = en.isIntersecting; cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(loop);
    }).observe(el);
    fit();
  }
  // gira, projeta e desenha um ponto; cor 0 = branco, 1 = vermelho
  function plot(c, ptr, x, y, z, v, a, col) {
    const x1 = x * v.cR - z * v.sR, z1 = x * v.sR + z * v.cR;
    const y2 = y * v.cT - z1 * v.sT, z2 = y * v.sT + z1 * v.cT;
    const p = 3.2 / (3.2 + z2 + 1.2);
    let sx = v.cx + x1 * v.scale * p, sy = v.cy - y2 * v.scale * p;
    const ddx = sx - ptr.x, ddy = sy - ptr.y, d2 = ddx * ddx + ddy * ddy;
    let hot = 0;
    if (d2 < 10000) { const d = Math.sqrt(d2) || 1, f = 1 - d / 100; hot = f; sx += ddx / d * f * f * 34; sy += ddy / d * f * f * 34; }
    const depth = Math.min(1, Math.max(0, p - .55) * 2.2);
    a *= .25 + depth * .75;
    if (a < .03 && hot < .15) return;
    const r = .45 + depth * .9;
    if (hot > .15) c.fillStyle = `rgba(240,70,62,${Math.min(1, a + hot)})`;
    else if (col) c.fillStyle = `rgba(232,58,52,${Math.min(1, a * 1.2)})`;
    else c.fillStyle = `rgba(244,241,240,${Math.min(1, a)})`;
    c.fillRect(sx - r, sy - r, r * 2, r * 2);
  }
  function view(rotY, tilt, cx, cy, scale) {
    return { cR: Math.cos(rotY), sR: Math.sin(rotY), cT: Math.cos(tilt), sT: Math.sin(tilt), cx, cy, scale };
  }

  /* Camadas empilhadas: estratégia, identidade, conteúdo e presença, uma sustentando a outra */
  const LAYERS = 4, layerPts = []; // [x, y, z, camada, tipo] — tipo 0 borda, 1 face de cima, 2 lateral
  (function build() {
    const th = .2;
    for (let L = 0; L < LAYERS; L++) {
      const r = .62 - L * .05, y = -.84 + L * .56;
      const ring = (yy, n, kind, rr = r, off = 0) => {
        for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2 + off; layerPts.push([Math.cos(t) * rr, yy, Math.sin(t) * rr, L, kind]); }
      };
      ring(y + th / 2, Math.round(r * 300), 0);
      ring(y - th / 2, Math.round(r * 300), 0);
      for (const f of [-1 / 3, 0, 1 / 3]) ring(y + th * f / 2 * 2, Math.round(r * 170), 2, r, f);
      // face de cima em espiral, para o giro aparecer
      const n = Math.round(r * 520);
      for (let i = 1; i < n; i++) {
        const rr = r * .96 * Math.sqrt(i / n), t = i * 2.39996;
        layerPts.push([Math.cos(t) * rr, y + th / 2, Math.sin(t) * rr, L, 1]);
      }
    }
  })();

  scene(document.getElementById('camadas'), (c, w, h, t, ptr) => {
    const v = view(t * .18 + mx * .6, .5 + my * .1, w / 2, h / 2, Math.min(h * .4, w * .62));
    // as camadas se afastam e se encaixam devagar
    const gap = Math.sin(t * .9) * .05;
    // brilho subindo da base até o topo
    const ph = ((t * .32) % 1) * (LAYERS + 1.2) - .6;
    const rot = [], glow = [];
    for (let L = 0; L < LAYERS; L++) {
      const sp = (.12 + L * .05) * (L % 2 ? -1 : 1);
      rot.push([Math.cos(t * sp), Math.sin(t * sp)]);
      glow.push(Math.exp(-((L - ph) ** 2) / .3));
    }
    for (const [x0, y0, z0, L, kind] of layerPts) {
      const [cR, sR] = rot[L], g = glow[L];
      const x = x0 * cR - z0 * sR, z = x0 * sR + z0 * cR, y = y0 + (L - 1.5) * gap + g * .03;
      const base = kind === 0 ? .85 : kind === 1 ? .5 : .55;
      plot(c, ptr, x, y, z, v, base + g * .5, g > .45);
    }
  });

  /* Símbolo da Space em 3D: o anel com a bolinha na parte de baixo, à direita */
  const symPts = []; // [x, y, z, u, parte] — parte 0 anel, 1 bolinha; u = posição ao longo do anel (0 a 1)
  const BALL = [.83, -.65, 0], BALL_R = .41; // proporções tiradas do logo
  (function build() {
    const R = 1, r = .22, NU = 190, NV = 26;
    for (let i = 0; i < NU; i++) {
      const u = i / NU, a = u * Math.PI * 2;
      for (let j = 0; j < NV; j++) {
        const b = j / NV * Math.PI * 2 + i * .21;
        const rr = R + Math.cos(b) * r;
        symPts.push([Math.cos(a) * rr, Math.sin(a) * rr, Math.sin(b) * r, u, 0]);
      }
    }
    const n = 1500;
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + .5) / n, rr = Math.sqrt(1 - y * y), a = i * 2.39996;
      symPts.push([BALL[0] + Math.cos(a) * rr * BALL_R, BALL[1] + y * BALL_R, BALL[2] + Math.sin(a) * rr * BALL_R, 0, 1]);
    }
  })();

  scene(document.getElementById('simbolo'), (c, w, h, t, ptr) => {
    const v = view(Math.sin(t * .35) * .9 + mx * .6, .12 + Math.sin(t * .27) * .1 + my * .1, w / 2, h / 2, Math.min(h * .36, w * .36));
    // brilho que dá a volta no anel, como algo em órbita
    const head = (t * .16) % 1;
    const beat = Math.max(0, Math.sin(t * 2.2));
    for (const [x, y, z, u, part] of symPts) {
      if (part === 0) {
        const d = (u - head + 1) % 1;            // distância atrás do brilho
        const glow = Math.exp(-d * 7);
        plot(c, ptr, x, y, z, v, .38 + glow * .62, glow < .55);
      } else {
        // a bolinha respira devagar
        const k = 1 + beat * .05;
        plot(c, ptr, BALL[0] + (x - BALL[0]) * k, BALL[1] + (y - BALL[1]) * k, z * k, v, .7 + beat * .3, 1);
      }
    }
  });

  /* ---------- Formulário que abre o WhatsApp com nome, empresa e mensagem ---------- */
  const waForm = document.getElementById('wa-form'), waNote = document.getElementById('wa-form-note');
  waForm.addEventListener('submit', e => {
    e.preventDefault();
    const nome = waForm.nome.value.trim(), empresa = waForm.empresa.value.trim(), msg = waForm.mensagem.value.trim();
    waForm.nome.setAttribute('aria-invalid', !nome);
    if (!nome) { waNote.textContent = 'Digite seu nome.'; waForm.nome.focus(); return; }
    const text = `Olá, Space! Meu nome é ${nome}` + (empresa ? `, da ${empresa}` : '') + '.' + (msg ? `\n\n${msg}` : '');
    window.open('https://wa.me/5592994332941?text=' + encodeURIComponent(text), '_blank', 'noopener');
    waNote.textContent = 'Abrimos o WhatsApp com a sua mensagem. É só tocar em enviar.';
  });

  /* ---------- Vídeo do Muse: botão de som ---------- */
  const museVideo = document.querySelector('.muse-video'), museSound = document.querySelector('.muse-sound');
  if (museVideo && museSound) {
    museSound.addEventListener('click', () => {
      museVideo.muted = !museVideo.muted;
      if (!museVideo.muted) museVideo.play();
      museSound.setAttribute('aria-pressed', !museVideo.muted);
      museSound.textContent = museVideo.muted ? 'Ativar som' : 'Desativar som';
    });
  }

  /* ---------- Efeitos de rolagem e cards ---------- */
  const prog = document.getElementById('prog');
  const man = document.querySelector('.manifesto');
  const mp = man.querySelector('p');
  // separa o manifesto em palavras
  (function split(node, dim) {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(t => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
          const w = document.createElement('span'); w.className = 'w' + (dim ? ' d' : ''); w.textContent = t; frag.appendChild(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) split(n, true);
    });
  })(mp, false);
  const words = [...mp.querySelectorAll('.w')];
  if (!reduce) man.classList.add('split');
  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    prog.style.setProperty('--p', max > 0 ? scrollY / max : 0);
    if (!reduce) {
      const r = mp.getBoundingClientRect();
      const k = Math.min(1, Math.max(0, (innerHeight * .85 - r.top) / (r.height + innerHeight * .35)));
      const n = Math.round(k * words.length);
      words.forEach((w, i) => w.classList.toggle('lit', i < n));
    }
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  // holofote seguindo o mouse nos cards
  document.querySelectorAll('.svc').forEach(c => c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }));
  // botões magnéticos
  if (!reduce && matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.cta, .nav .pill').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px, ${(e.clientY - r.top - r.height / 2) * .3}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

})();
