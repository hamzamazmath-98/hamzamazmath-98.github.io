// One day at the coffee kiosk, one cup per sale
import { kiosk, DAYS } from './model.js';

const SHELF = 400; // 12,000 cups a month
const $ = (id) => document.getElementById(id);
const num = (v) => Math.round(v).toLocaleString('en-US');

export function createKiosk(paint) {
  const svg = $('cups');
  const inputs = { cups: $('cupsIn'), price: $('price'), costs: $('costs') };
  let cols = 25, cell = 24, aim = null;

  function cup(i) {
    const s = cell / 13;
    const x = (i % cols) * cell + s * 1.5, y = Math.floor(i / cols) * cell + s * 0.8;
    const p = (a, b) => `${(x + a * s).toFixed(1)} ${(y + b * s).toFixed(1)}`;
    return `M${p(0.2, 0)}L${p(9.8, 0)}L${p(9.8, 1.9)}L${p(0.2, 1.9)}ZM${p(1, 2.7)}L${p(9, 2.7)}L${p(8.1, 11)}L${p(1.9, 11)}Z`;
  }
  const cups = (from, to) => { let d = ''; for (let i = from; i < to; i++) d += cup(i); return d; };

  function update() {
    const monthly = +inputs.cups.value;
    const price = +inputs.price.value;
    const costs = +inputs.costs.value / 100;
    const k = kiosk({ cups: monthly, price, costs });
    const sold = Math.round(monthly / DAYS);
    const need = k.breakEvenDaily;

    $('cupsOut').value = num(monthly);
    $('priceOut').value = `SAR ${price % 1 ? price.toFixed(2) : price}`;
    $('costsOut').value = `${Math.round(costs * 100)}%`;
    Object.values(inputs).forEach(paint);

    const loss = k.profit < 0;
    $('profit').value = `${loss ? '−' : ''}SAR ${num(Math.abs(k.profit))}`;
    $('profit').classList.toggle('neg', loss);
    $('profitSay').textContent = loss ? `a month. It needs ${num(k.breakEven - monthly)} more cups to break even.` : 'profit a month';
    $('payback').value = Number.isFinite(k.payback)
      ? (k.payback > 60 ? 'Over 5 years' : `${k.payback.toFixed(1)} months`) : 'No payback';
    $('paybackSay').textContent = `${Number.isFinite(k.payback) ? 'to earn back' : 'on'} the SAR 200,000 set-up cost`;
    $('kioskTitle').textContent = `The first ${need} cups each day pay the bills`;

    let d = '';
    let rows = '';
    for (const b of k.bills) {
      const to = Math.min(b.to, sold);
      if (to > b.from) d += `<path class="${b.key}" d="${cups(b.from, to)}"/>`;
      rows += `<li><i class="${b.key}"></i><span>${b.name}</span><span>${b.to - b.from} cups</span></li>`;
    }
    if (sold > need) d += `<path class="kept" d="${cups(need, sold)}"/>`;
    if (sold < need) d += `<path class="missing" d="${cups(sold, Math.min(need, SHELF))}"/>`;
    let dots = '';
    for (let i = Math.max(sold, need); i < SHELF; i++) {
      dots += `<circle cx="${(i % cols + 0.5) * cell}" cy="${(Math.floor(i / cols) + 0.5) * cell}" r="1.5"/>`;
    }
    rows += sold >= need
      ? `<li><i class="kept"></i><span>Yours to keep</span><span>${sold - need} cups</span></li>`
      : `<li><i class="missing"></i><span>Still to sell</span><span>${need - sold} cups</span></li>`;
    svg.innerHTML = `<g class="shelf">${dots}</g>${d}<rect class="aim" width="${cell}" height="${cell}" rx="5"/>`;
    aim = svg.querySelector('.aim');
    $('bills').innerHTML = rows;
  }

  function resize() {
    const w = svg.parentElement.clientWidth;
    if (!w) return;
    cols = w < 480 ? 20 : 25;
    cell = w / cols;
    const h = Math.ceil(SHELF / cols) * cell;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.style.height = `${h}px`;
    update();
  }

  function at(e) {
    const r = svg.getBoundingClientRect();
    const c = Math.floor((e.clientX - r.left) / cell), row = Math.floor((e.clientY - r.top) / cell);
    const i = row * cols + c;
    return c >= 0 && c < cols && i >= 0 && i < SHELF ? i : null;
  }
  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const i = at(e);
    aim.style.display = i === null ? 'none' : 'block';
    if (i !== null) { aim.setAttribute('x', (i % cols) * cell); aim.setAttribute('y', Math.floor(i / cols) * cell); }
  });
  svg.addEventListener('pointerleave', () => { aim.style.display = 'none'; });
  svg.addEventListener('click', (e) => {
    const i = at(e);
    if (i === null) return;
    inputs.cups.value = (i + 1) * DAYS;
    update();
  });
  for (const input of Object.values(inputs)) input.addEventListener('input', update);
  new ResizeObserver(resize).observe(svg.parentElement);
  resize();
}
