import { value, market, SCENARIOS } from './model.js';
import { createField, money } from './field.js';
import { createSketch } from './sketch.js';
import { createKiosk } from './kiosk.js';
import { createFlow } from './flow.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const paint = (input) => {
  const span = input.max - input.min;
  input.style.setProperty('--fill', `${((input.value - input.min) / span) * 100}%`);
};

/* Valuation: the hero dials drive the skyline and the section below it */
const state = { scenario: 'up', rate: 10, growth: 3 };
const field = createField($('field'), {
  calm,
  onPick(rate, growth) { state.rate = rate; state.growth = growth; show(); },
});

function show(first) {
  const v = value(state.scenario, state.rate / 100, state.growth / 100);
  $('rate').value = state.rate;
  $('growth').value = state.growth;
  $('rateOut').value = `${state.rate}%`;
  $('growthOut').value = `${state.growth}%`;
  paint($('rate')); paint($('growth'));
  $('ev').value = money(v.ev);
  $('pvYears').value = money(v.years);
  $('pvTail').value = money(v.terminalPv);
  $('tailPct').value = `${Math.round((v.terminalPv / v.ev) * 100)}%`;
  const [years, tail] = $('split').children;
  years.style.flexGrow = v.years / v.ev;
  tail.style.flexGrow = v.terminalPv / v.ev;
  field.set({ ...state, first });
}

$('dials').addEventListener('input', (e) => {
  if (e.target.name === 'scenario') {
    state.scenario = e.target.value;
    // Each scenario in the workbook has its own long-run growth rate
    state.growth = SCENARIOS[state.scenario].terminalGrowth * 100;
  } else state[e.target.id] = +e.target.value;
  show();
});
show(true);

/* Market sizing: areas are true to scale */
const full = market('all').tam;
const nest = document.querySelector('.nest');
$('segment').addEventListener('input', (e) => sizeMarket(e.target.value));
function sizeMarket(segment) {
  const m = market(segment);
  for (const k of ['tam', 'sam', 'som']) {
    $(k).value = money(m[k]);
    nest.querySelector(`.${k}`).style.width = `${Math.sqrt(m[k] / full) * 100}%`;
  }
  $('sam').dataset.f = { all: '= 40% of hospitals + 50% of nursing homes', hospitals: '= 40% of the hospital market', nursing: '= 50% of the nursing home market' }[segment];
  $('som').dataset.f = { all: '= 10% and 15% of what it could serve', hospitals: '= 10% of what it could serve', nursing: '= 15% of what it could serve' }[segment];
}
sizeMarket('all');

createSketch($('plot'), { say: $('sketchSay'), compare: $('compare'), redraw: $('redraw') });
createKiosk(paint);
createFlow($('flow'), { say: $('flowSay'), chase: $('chase'), banked: $('banked') });

/* Theme: the new colours open out from the button */
$('theme').addEventListener('click', (e) => {
  const apply = () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* private mode */ }
    document.querySelector('meta[name=theme-color]').content = next === 'dark' ? '#0f1c17' : '#e8eee3';
    field.recolor();
  };
  if (!document.startViewTransition || calm) return apply();
  const r = e.currentTarget.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(apply).ready.then(() => {
    root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
      { duration: 550, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  }).catch(() => {});
});

/* Show formulas, also on Ctrl + ` like the spreadsheet */
const formulas = () => {
  const on = document.body.classList.toggle('fx');
  $('formulas').setAttribute('aria-pressed', on);
};
$('formulas').addEventListener('click', formulas);
addEventListener('keydown', (e) => { if (e.ctrlKey && e.key === '`') { e.preventDefault(); formulas(); } });

/* Header */
const bar = document.querySelector('.bar');
new IntersectionObserver(([e]) => bar.classList.toggle('stuck', !e.isIntersecting), { rootMargin: '-1px 0px 0px' })
  .observe(document.querySelector('.intro'));
const links = new Map([...document.querySelectorAll('#nav a')].map((a) => [a.hash.slice(1), a]));
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) links.get(e.target.id).toggleAttribute('aria-current', e.isIntersecting);
}, { rootMargin: '-45% 0px -54%' });
links.forEach((a, id) => spy.observe($(id)));
$('nav').addEventListener('click', (e) => { if (e.target.closest('a')) try { $('nav').hidePopover(); } catch { /* not open */ } });

$('copy').addEventListener('click', async (e) => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('hamza.m.azmath@gmail.com'); b.textContent = 'Copied'; }
  catch { b.textContent = 'Select it to copy'; }
  setTimeout(() => { b.textContent = 'Copy'; }, 1800);
});
