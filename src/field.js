// The hero visual: two fields of dots on one canvas. On the left a dot appears
// for every human birth, at the real rate; on the right a dot appears for every
// brain's worth of silicon switched on, at the model's rate. Each dot fades
// after LIFE seconds, so how crowded a side looks is its rate.

const LIFE = 14;          // seconds a dot stays visible
const MAX_DOTS = 2600;    // per side; past this a dot stands for more than one brain

/** Smallest of 1, 10, 100… that keeps a side under MAX_DOTS. Exported for tests. */
export function dotUnit(ratePerSecond, life = LIFE, max = MAX_DOTS) {
  let unit = 1;
  while ((ratePerSecond / unit) * life > max) unit *= 10;
  return unit;
}

export function mountField(canvas, { onTick } = {}) {
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let rates = { human: 0, silicon: 0 };
  let unit = 1;
  let dots = { human: [], silicon: [] };
  let owed = { human: 0, silicon: 0 };
  let colors = {};
  let w = 0, h = 0, dpr = 1;
  let last = null;
  let elapsed = 0;
  let visible = true;
  let raf = 0;

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    colors = { human: cs.getPropertyValue('--c-human').trim(), silicon: cs.getPropertyValue('--c-silicon').trim() };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(performance.now() / 1000);
  }

  function spawn(side, born) {
    dots[side].push({ x: Math.random(), y: Math.random(), born });
  }

  /** Fill both sides to their steady state, so the picture is right on first paint. */
  function seed(now) {
    for (const side of ['human', 'silicon']) {
      dots[side] = [];
      const n = Math.round((rates[side] / unit) * LIFE);
      for (let i = 0; i < n; i++) spawn(side, now - Math.random() * LIFE);
    }
  }

  function paint(now) {
    ctx.clearRect(0, 0, w, h);
    const half = w / 2;
    const pad = 14;
    const r = Math.max(2.1, Math.min(4.2, w / 300));
    for (const [side, offset] of [['human', 0], ['silicon', half]]) {
      ctx.fillStyle = colors[side];
      for (const d of dots[side]) {
        const age = now - d.born;
        if (age < 0 || age > LIFE) continue;
        // A quick flash on arrival, then a slow fade.
        const flash = Math.max(0, 1 - age / 0.5);
        const alpha = Math.min(1, age / 0.08) * (0.25 + 0.75 * (1 - age / LIFE) ** 1.4);
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(offset + pad + d.x * (half - 2 * pad), pad + d.y * (h - 2 * pad), r * (1 + flash * 1.6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame(t) {
    raf = 0;
    const now = t / 1000;
    if (last == null) last = now;
    const dt = Math.min(now - last, 1);
    last = now;
    elapsed += dt;
    for (const side of ['human', 'silicon']) {
      owed[side] += (rates[side] / unit) * dt;
      while (owed[side] >= 1) { spawn(side, now - Math.random() * dt); owed[side] -= 1; }
      if (dots[side].length && now - dots[side][0].born > LIFE) dots[side] = dots[side].filter((d) => now - d.born <= LIFE);
    }
    paint(now);
    onTick?.(elapsed);
    schedule();
  }

  function schedule() {
    if (!raf && visible && !reduce.matches && !document.hidden) raf = requestAnimationFrame(frame);
  }

  // With reduced motion the field is a still picture; the counters still tick.
  let slow = setInterval(() => {
    if (reduce.matches && !document.hidden) { elapsed += 1; onTick?.(elapsed); }
  }, 1000);

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = null; schedule(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { last = null; schedule(); });
  reduce.addEventListener?.('change', () => { last = null; schedule(); });

  readColors();

  return {
    /** rates in brains per second for each side */
    setRates(next) {
      rates = next;
      unit = dotUnit(Math.max(next.human, next.silicon));
      seed(performance.now() / 1000);
      paint(performance.now() / 1000);
      schedule();
      return unit;
    },
    recolor() { readColors(); paint(performance.now() / 1000); },
    destroy() { clearInterval(slow); cancelAnimationFrame(raf); },
  };
}
