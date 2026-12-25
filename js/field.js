// The hero skyline: one column per (discount rate, growth) pair, drawn on a
// plain 2D canvas. It only draws when something changes, so it idles at zero cost.
import { value } from './model.js';

const RATES = Array.from({ length: 13 }, (_, i) => 8 + i * 0.5);
const GROWTHS = Array.from({ length: 9 }, (_, i) => 1 + i * 0.5);
const NX = RATES.length;
const NY = GROWTHS.length;
const TILT = 0.5;
const TOP = value('up', 0.08, 0.05).ev;
const HEIGHT = 7;
const SIDES = [
  { n: [1, 0], c: [[1, 0], [1, 1]] },
  { n: [-1, 0], c: [[0, 1], [0, 0]] },
  { n: [0, 1], c: [[1, 1], [0, 1]] },
  { n: [0, -1], c: [[0, 0], [1, 0]] },
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c) => `rgb(${c.map(Math.round).join(',')})`;
const ease = (t) => 1 - (1 - t) ** 4;

export function createField(canvas, { onPick, calm }) {
  const ctx = canvas.getContext('2d');
  const cells = [];
  for (let x = 0; x < NX; x++) for (let y = 0; y < NY; y++) cells.push({ x, y, h: 0.02, from: 0.02, to: 0.02, wait: 0 });

  let w = 0, h = 0, unit = 20, ox = 0, oy = 0;
  let yaw = 2.2;
  let scenario = 'up';
  let picked = { x: 4, y: 4 };
  let hover = null;
  let colors = {};
  let start = 0, playing = false, queued = false;
  let hits = [];

  const evAt = (x, y) => value(scenario, RATES[x] / 100, GROWTHS[y] / 100).ev;

  function project(x, y, z) {
    const a = x - NX / 2, b = y - NY / 2;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return [ox + (a * c - b * s) * unit, oy + (a * s + b * c) * unit * TILT - z * unit * 0.86];
  }
  const depth = (x, y) => (x - NX / 2) * Math.sin(yaw) + (y - NY / 2) * Math.cos(yaw);

  function face(points, fill) {
    ctx.beginPath();
    points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function draw(now) {
    queued = false;
    if (!w) return;
    if (playing) {
      const t = now - start;
      let busy = false;
      for (const c of cells) {
        const p = Math.min(1, Math.max(0, (t - c.wait) / 900));
        c.h = c.from + (c.to - c.from) * ease(p);
        if (p < 1) busy = true;
      }
      playing = busy;
      if (busy) request();
    }

    ctx.clearRect(0, 0, w, h);
    const g = 0.13;
    const visible = SIDES.filter(({ n }) => n[0] * Math.sin(yaw) + n[1] * Math.cos(yaw) > 0.001)
      .map((s) => ({ ...s, shade: s.n[0] * Math.cos(yaw) - s.n[1] * Math.sin(yaw) > 0 ? 0.36 : 0.18 }));
    hits = [];

    drawAxes();
    for (const c of [...cells].sort((a, b) => depth(a.x, a.y) - depth(b.x, b.y))) {
      const on = c.x === picked.x && c.y === picked.y;
      const over = hover && c.x === hover.x && c.y === hover.y;
      const base = on ? colors.blue : mix(colors.lo, colors.hi, Math.min(1, Math.sqrt(c.h / HEIGHT) * 1.05));
      const at = (i, j) => [c.x + (i ? 1 - g : g), c.y + (j ? 1 - g : g)];
      const outline = [];
      for (const { c: [p, q], shade } of visible) {
        const [ax, ay] = at(...p), [bx, by] = at(...q);
        const quad = [project(ax, ay, 0), project(bx, by, 0), project(bx, by, c.h), project(ax, ay, c.h)];
        face(quad, css(mix(base, colors.shade, shade)));
        outline.push(quad);
      }
      const top = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)].map(([a, b]) => project(a, b, c.h));
      face(top, css(over && !on ? mix(base, colors.blue, 0.55) : base));
      outline.push(top);
      hits.push({ c, quads: outline });
    }
    drawFlag();
  }

  function font(size, weight = 450) {
    ctx.font = `${weight} ${size}px "Mona Sans", "Segoe UI", system-ui, sans-serif`;
  }

  function drawAxes() {
    const small = w < 520;
    font(small ? 13 : 15);
    ctx.fillStyle = colors.quiet;
    ctx.textBaseline = 'middle';
    const pad = 0.75;
    // Put each label on whichever edge currently faces the reader
    const yEdge = Math.cos(yaw) > 0 ? NY + pad : -pad;
    const xEdge = Math.sin(yaw) > 0 ? NX + pad : -pad;
    const label = (text, x, y) => {
      const [px, py] = project(x, y, 0);
      const side = px - ox;
      ctx.textAlign = Math.abs(side) < 30 ? 'center' : side < 0 ? 'right' : 'left';
      const room = ctx.measureText(text).width + 6;
      const clamped = side < 0 ? Math.max(px, ctx.textAlign === 'right' ? room : 6) : Math.min(px, w - (ctx.textAlign === 'left' ? room : 6));
      ctx.fillText(text, clamped, py + 9);
    };
    label('8%', 0.5, yEdge);
    label('Discount rate', NX / 2, yEdge);
    label('14%', NX - 0.5, yEdge);
    label('1%', xEdge, 0.5);
    label('Growth', xEdge, NY / 2);
    label('5%', xEdge, NY - 0.5);
  }

  function drawFlag() {
    const f = hover || picked;
    const c = cells[f.x * NY + f.y];
    const [px, py] = project(f.x + 0.5, f.y + 0.5, c.h);
    const text = `${money(evAt(f.x, f.y))}`;
    const under = `${RATES[f.x]}% rate, ${GROWTHS[f.y]}% growth`;
    font(18, 650);
    const w1 = ctx.measureText(text).width;
    font(13.5);
    const bw = Math.max(w1, ctx.measureText(under).width) + 22, bh = 52;
    const lift = 38;
    const bx = Math.min(Math.max(px - bw / 2, 4), w - bw - 4);
    const by = Math.max(4, py - lift - bh);
    ctx.strokeStyle = css(colors.blue);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, by + bh); ctx.stroke();
    ctx.fillStyle = css(colors.blue);
    ctx.beginPath(); ctx.arc(px, py, 3.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 7); ctx.fill();
    ctx.fillStyle = colors.onBlue;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    font(18, 650); ctx.fillText(text, bx + 11, by + 23);
    font(13.5); ctx.fillText(under, bx + 11, by + 41);
  }

  function request() {
    if (!queued) { queued = true; requestAnimationFrame(draw); }
  }

  function retarget(stagger) {
    for (const c of cells) {
      c.from = c.h;
      c.to = Math.max(0.05, (evAt(c.x, c.y) / TOP) * HEIGHT);
      c.wait = stagger ? Math.hypot(c.x - picked.x, c.y - picked.y) * 55 : 0;
      if (calm) c.h = c.to;
    }
    start = performance.now();
    playing = !calm;
    request();
  }

  function recolor() {
    const s = getComputedStyle(document.documentElement);
    const get = (n) => s.getPropertyValue(n).trim();
    const dark = document.documentElement.dataset.theme === 'dark';
    colors = {
      lo: rgb(get('--col-lo')), hi: rgb(get('--col-hi')), blue: rgb(get('--blue')),
      shade: dark ? [6, 14, 11] : [12, 40, 30],
      quiet: get('--ink-2'), onBlue: get('--on-blue'),
    };
    request();
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // The base's widest turn is its diagonal; the back corner carries the tallest column
    const diag = Math.hypot(NX, NY);
    unit = Math.min((w - 24) / (diag + 1.6), (h - 48) / (diag * TILT + HEIGHT * 0.84));
    ox = w / 2;
    oy = h - unit * diag * TILT * 0.5 - 30;
    request();
  }

  function find(ev) {
    const r = canvas.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    for (let i = hits.length - 1; i >= 0; i--) {
      if (hits[i].quads.some((q) => inside(q, x, y))) return hits[i].c;
    }
    return null;
  }

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, yaw, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (drag) {
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 5) { drag.moved = true; hover = null; canvas.classList.add('turning'); }
      if (drag.moved) { yaw = drag.yaw - dx * 0.007; request(); }
    } else if (e.pointerType === 'mouse') {
      const c = find(e);
      if (c !== hover) { hover = c; request(); }
    }
  });
  const release = (e) => {
    if (drag && !drag.moved && e.type === 'pointerup') {
      const c = find(e);
      if (c) onPick(RATES[c.x], GROWTHS[c.y]);
    }
    drag = null;
    canvas.classList.remove('turning');
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { if (!drag && hover) { hover = null; request(); } });

  new ResizeObserver(resize).observe(canvas);
  recolor();
  resize();
  document.fonts?.ready.then(request);
  document.fonts?.addEventListener?.('loadingdone', request);

  return {
    recolor,
    set(next) {
      const change = next.scenario !== scenario;
      scenario = next.scenario;
      picked = { x: RATES.indexOf(next.rate), y: GROWTHS.indexOf(next.growth) };
      if (change || next.first) retarget(true); else request();
    },
  };
}

function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

export function money(v) {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e8) return `$${Math.round(v / 1e6)}M`;
  return `$${(v / 1e6).toFixed(1)}M`;
}
