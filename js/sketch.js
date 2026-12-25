// "Draw the forecast before you see mine"
import { forecast, YEARS } from './model.js';
import { money } from './field.js';

const MAX = 300e6;
const M = { l: 48, r: 60, t: 16, b: 30 };
const real = forecast('up').map((y) => y.revenue);

export function createSketch(box, { say, compare, redraw }) {
  const intro = say.textContent;
  let guess, shown, w, h;
  const x = (i) => M.l + (i / 4) * (w - M.l - M.r);
  const y = (v) => M.t + (1 - v / MAX) * (h - M.t - M.b);
  const done = () => guess.every((v) => v !== null);

  function reset() {
    guess = [real[0], null, null, null, null];
    shown = false;
    say.textContent = intro;
    compare.disabled = true;
    compare.hidden = false;
    redraw.hidden = true;
    render();
  }

  function render(animate) {
    w = box.clientWidth; h = box.clientHeight;
    if (!w) return;
    const line = (vals) => vals.map((v, i) => (v === null ? '' : `${x(i)},${y(v)}`)).filter(Boolean).join(' L');
    let s = '';
    for (const v of [0, 100e6, 200e6, 300e6]) {
      s += `<line class="grid" x1="${M.l}" x2="${w - M.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${M.l - 10}" y="${y(v) + 5}" text-anchor="end">${v ? `$${v / 1e6}M` : '0'}</text>`;
    }
    YEARS.forEach((yr, i) => { s += `<text x="${x(i)}" y="${h - 6}" text-anchor="middle">${yr}</text>`; });
    if (guess[1] === null) s += `<path class="hint" d="M${x(0) + 14},${y(real[0]) - 6} L${x(4)},${y(190e6)}"/>`;
    if (shown) {
      real.forEach((v, i) => { if (i) s += `<line class="gap" x1="${x(i)}" x2="${x(i)}" y1="${y(v)}" y2="${y(guess[i])}"/>`; });
      s += `<path pathLength="1" class="mine${animate ? ' draw' : ''}" d="M${line(real)}"/>`;
      real.forEach((v, i) => { s += `<circle cx="${x(i)}" cy="${y(v)}" r="5.5" fill="var(--g1)"/>`; });
    }
    s += `<path class="yours" d="M${line(guess)}"/>`;
    guess.forEach((v, i) => { if (v !== null) s += `<circle cx="${x(i)}" cy="${y(v)}" r="6.5" fill="${i ? 'var(--blue)' : 'var(--g1)'}"/>`; });
    if (shown) {
      // Keep the two end labels from sitting on top of each other
      let a = y(real[4]) + 5, b = y(guess[4]) + 5;
      if (Math.abs(a - b) < 20) { const mid = (a + b) / 2; const up = a <= b ? -1 : 1; a = mid + up * 10; b = mid - up * 10; }
      s += `<text class="lab" x="${x(4) + 12}" y="${a}">Model</text><text class="lab" x="${x(4) + 12}" y="${b}">You</text>`;
    }
    box.innerHTML = `<svg role="img" aria-label="Revenue forecast from 2023 to 2027. ${shown ? 'Your sketch against the model.' : 'Draw the next four years.'}">${s}</svg>`;
  }

  function put(e) {
    const r = box.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - M.l) / (w - M.l - M.r)) * 4);
    if (i < 1 || i > 4) return;
    const v = (1 - (e.clientY - r.top - M.t) / (h - M.t - M.b)) * MAX;
    guess[i] = Math.min(MAX, Math.max(0, v));
    // Fill any year the pointer skipped over
    for (let k = 1; k < i; k++) if (guess[k] === null) guess[k] = guess[k - 1] + (guess[i] - guess[k - 1]) / (i - k + 1);
    compare.disabled = !done();
    render();
  }

  let down = false;
  box.addEventListener('pointerdown', (e) => { if (shown) return; down = true; box.setPointerCapture(e.pointerId); put(e); });
  box.addEventListener('pointermove', (e) => { if (down) put(e); });
  for (const n of ['pointerup', 'pointercancel']) box.addEventListener(n, () => { down = false; });

  // Keyboard: left and right pick a year, up and down move it
  box.tabIndex = 0;
  box.setAttribute('role', 'application');
  box.setAttribute('aria-label', 'Forecast chart. Left and right arrows choose a year, up and down arrows set revenue.');
  let at = 1;
  box.addEventListener('keydown', (e) => {
    if (shown) return;
    const step = { ArrowUp: 5e6, ArrowDown: -5e6 }[e.key];
    if (e.key === 'ArrowRight') at = Math.min(4, at + 1);
    else if (e.key === 'ArrowLeft') at = Math.max(1, at - 1);
    else if (!step) return;
    e.preventDefault();
    for (let k = 1; k <= at; k++) guess[k] ??= guess[k - 1];
    if (step) guess[at] = Math.min(MAX, Math.max(0, guess[at] + step));
    compare.disabled = !done();
    say.textContent = `${YEARS[at]}: ${money(guess[at])}`;
    render();
  });

  compare.addEventListener('click', () => {
    shown = true;
    const miss = real.slice(1).reduce((a, v, i) => a + Math.abs(guess[i + 1] - v) / v, 0) / 4;
    const pct = Math.round(miss * 100);
    const end = guess[4] < real[4] * 0.97 ? 'low' : guess[4] > real[4] * 1.03 ? 'high' : '';
    say.textContent = `You were ${pct}% off on average${end ? ` and finished ${end}` : ', and nailed the last year'}. My uptrend speeds up from 15% growth a year to 25%, so it bends upwards and ends at $259M.`;
    compare.hidden = true;
    redraw.hidden = false;
    redraw.focus({ preventScroll: true });
    render(true);
  });
  redraw.addEventListener('click', reset);
  new ResizeObserver(() => render()).observe(box);
  reset();
}
