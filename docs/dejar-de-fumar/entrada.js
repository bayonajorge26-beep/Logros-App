/* Entrada: el humo llena la pantalla, el cigarro se parte y todo se enfoca. Se salta con un toque. */
let entrando = false;
const moldeEntrada = document.querySelector('#entrada').cloneNode(true);
function verEntrada(capa) {
  if (entrando) return;
  if (!capa) { capa = moldeEntrada.cloneNode(true); document.body.prepend(capa); }
  entrando = true;
  document.documentElement.classList.add('entrando');
  const lienzo = capa.querySelector('canvas'), g = lienzo.getContext('2d');
  // A media resolución: el humo es borroso y así va fluido en móviles viejos.
  const W = lienzo.width = Math.ceil(innerWidth / 2), H = lienzo.height = Math.ceil(innerHeight / 2), S = Math.max(W, H);
  const ROTO = 1250, FIN = 3300, azar = (a, b) => a + Math.random() * (b - a);
  const nube = (r, v, a, f) => {
    const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d');
    for (let i = 0; i < 26; i++) {
      const q = azar(0, 6.28), d = azar(0, 42), R = azar(18, 38), px = 80 + Math.cos(q) * d, py = 80 + Math.sin(q) * d;
      const z = x.createRadialGradient(px, py, 0, px, py, R);
      z.addColorStop(0, `rgba(${r},${v},${a},${f})`); z.addColorStop(1, `rgba(${r},${v},${a},0)`);
      x.fillStyle = z; x.fillRect(0, 0, 160, 160);
    }
    return c;
  };
  const tipos = [nube(30, 25, 23, .17), nube(74, 66, 62, .16), nube(150, 140, 134, .16), nube(240, 104, 36, .15)];
  // Nacen en la brasa y suben; al partirse el cigarro salen despedidas.
  const humo = Array.from({ length: 84 }, (_, i) => ({
    s: tipos[i % 7 === 0 ? 3 : i % 3], t: i * 11, x: W * .5 + azar(-.1, .32) * W, y: H * .5 + azar(-10, 10),
    vx: azar(-.07, .05) * W, vy: -azar(.12, .55) * H, r: azar(.16, .34) * S, g: azar(-.6, .6), q: azar(0, 6), e: azar(-.9, .9),
  }));
  // Y el que sube del suelo hasta tapar la pantalla entera.
  for (let i = 0; i < 60; i++) humo.push({
    s: tipos[i % 8 === 0 ? 3 : i % 3], t: 250 + i * 13, x: azar(-.05, 1.05) * W, y: azar(.55, 1.15) * H,
    vx: azar(-.06, .06) * W, vy: -azar(.05, .4) * H, r: azar(.2, .36) * S, g: azar(-.5, .5), q: azar(0, 6), e: azar(-.9, .9),
  });
  const t0 = performance.now(); let partido = false, acabado = false;
  function fin() {
    if (acabado) return; acabado = true; entrando = false;
    document.documentElement.classList.remove('entrando', 'enfocando'); capa.remove();
    dispatchEvent(new Event('entrada-lista'));
  }
  function cuadro(ahora) {
    if (acabado) return;
    const t = ahora - t0;
    if (t >= FIN) return fin();
    if (t > ROTO && !partido) { partido = true; capa.classList.add('roto'); document.documentElement.classList.add('enfocando'); navigator.vibrate?.(30); }
    g.clearRect(0, 0, W, H);
    for (const p of humo) {
      const v = (t - p.t) / 1000; if (v < 0) continue;
      const k = Math.max(0, (t - ROTO) / 1000), sale = 1 - Math.exp(-2.6 * k);
      const a = Math.min(1, v * 1.7) * Math.max(0, 1 - Math.max(0, k - .25) / 1.5), R = p.r * (.35 + Math.min(1.1, v * .8) + k * .55);
      if (a <= 0) continue;
      const x = p.x + p.vx * v + p.e * W * 1.1 * sale, y = p.y + p.vy * (1 - Math.exp(-1.5 * v)) - H * .25 * sale;
      g.globalAlpha = a; g.save(); g.translate(x, y); g.rotate(p.q + p.g * v); g.drawImage(p.s, -R, -R, 2 * R, 2 * R); g.restore();
    }
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
  capa.addEventListener('pointerdown', fin);
  // Si el móvil se queda atascado, la app se abre igualmente.
  setTimeout(fin, FIN + 1200);
}
{
  const capa = document.querySelector('#entrada');
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) capa.remove();
  // Si se abre en segundo plano, espera a que se vea.
  else if (document.hidden) document.addEventListener('visibilitychange', () => verEntrada(capa), { once: true });
  else verEntrada(capa);
}
