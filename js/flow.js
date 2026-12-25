// Ten deals, from where they came from to whether the money arrived
import { DEALS } from './model.js';

const STAGES = { won: 'Won', open: 'Still open', lost: 'Lost' };
const total = (list) => list.reduce((a, d) => a + d.value, 0);

export function createFlow(box, { say, chase, banked }) {
  const deals = DEALS.map((d) => ({ ...d }));
  const rest = say.textContent;
  const sources = [...new Set(deals.map((d) => d.source))];

  function stack(groups, scale, gap) {
    let y = 34;
    return groups.filter((g) => g.list.length).map((g) => {
      const node = { ...g, y, h: total(g.list) * scale, at: {} };
      let inner = y;
      for (const d of g.list) { node.at[d.id] = inner; inner += d.value * scale; }
      y += node.h + gap;
      return node;
    });
  }

  function render() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w) return;
    const small = w < 620;
    const gap = small ? 26 : 22;
    const scale = (h - 40 - gap * 4) / total(deals);
    const bar = 5;
    const left = small ? 0 : 150, right = small ? 0 : 130;
    const X = [left, (left + w - right) / 2 - bar, w - right - bar];

    const order = { paid: 0, overdue: 1 };
    const won = deals.filter((d) => d.stage === 'won').sort((a, b) => order[a.cash] - order[b.cash]);
    const cols = [
      stack(sources.map((s) => ({ name: s, list: deals.filter((d) => d.source === s) })), scale, gap),
      stack(['won', 'open', 'lost'].map((k) => ({ name: STAGES[k], list: k === 'won' ? won : deals.filter((d) => d.stage === k) })), scale, gap * 1.6),
      stack([{ name: 'Paid', list: won.filter((d) => d.cash === 'paid') }, { name: 'Overdue', list: won.filter((d) => d.cash === 'overdue') }], scale, gap * 1.6),
    ];
    const pos = (col, id) => cols[col].find((n) => id in n.at)?.at[id];
    const ribbon = (x1, y1, x2, y2, t) => {
      const m = (x1 + x2) / 2;
      return `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}V${y2 + t}C${m} ${y2 + t} ${m} ${y1 + t} ${x1} ${y1 + t}Z`;
    };

    let s = '';
    for (const d of deals) {
      const t = Math.max(1, d.value * scale - 1.5);
      const kind = d.cash || d.stage;
      const mid = pos(1, d.id);
      s += `<path data-id="${d.id}" class="${kind}" d="${ribbon(X[0] + bar, pos(0, d.id), X[1], mid, t)}"/>`;
      if (d.cash) s += `<path data-id="${d.id}" class="${kind}" d="${ribbon(X[1] + bar, mid, X[2], pos(2, d.id), t)}"/>`;
    }
    cols.forEach((nodes, c) => nodes.forEach((n) => {
      s += `<rect class="node" x="${X[c]}" y="${n.y}" width="${bar}" height="${Math.max(2, n.h - 1.5)}" rx="1.5"/>`;
      const amt = `SAR ${total(n.list)}K`;
      const mid = n.y + n.h / 2;
      if (small || c === 1) {
        const anchor = ['start', 'middle', 'end'][c];
        const lx = [X[0], X[1] + bar / 2, X[2] + bar][c];
        s += `<text x="${lx}" y="${n.y - 7}" text-anchor="${anchor}">${n.name}${small ? '' : ` <tspan class="amt" fill="var(--ink-2)" font-weight="400">${amt}</tspan>`}</text>`;
      } else {
        const lx = c ? X[2] + bar + 14 : X[0] - 14;
        const anchor = c ? 'start' : 'end';
        s += `<text x="${lx}" y="${mid - 2}" text-anchor="${anchor}">${n.name}</text><text class="amt" x="${lx}" y="${mid + 17}" text-anchor="${anchor}">${amt}</text>`;
      }
    }));
    box.innerHTML = `<svg role="img" aria-label="Ten deals worth SAR 750K. SAR 565K was won, SAR 60K is still open and SAR 125K was lost. Of the won deals, SAR ${total(won.filter((d) => d.cash === 'paid'))}K is paid.">${s}</svg>`;

    banked.value = `SAR ${total(won.filter((d) => d.cash === 'paid'))}K`;
    const late = won.filter((d) => d.cash === 'overdue').sort((a, b) => b.days - a.days);
    chase.innerHTML = late.map((d) => `<button type="button" class="act" data-id="${d.id}">Collect SAR ${d.value}K, ${d.days} days late</button>`).join('')
      || '<button type="button" class="plain" data-reset>All paid. Put them back</button>';
  }

  function focus(id) {
    const svg = box.firstElementChild;
    svg.classList.toggle('focus', !!id);
    svg.querySelectorAll('path').forEach((p) => p.classList.toggle('on', p.dataset.id === id));
    const d = deals.find((x) => x.id === id);
    if (!d) { say.textContent = rest; return; }
    const end = d.cash === 'paid' ? 'won and paid' : d.cash ? `won, but ${d.days} days overdue` : d.stage === 'open' ? 'at proposal stage' : 'lost';
    say.textContent = `${d.id}: SAR ${d.value}K from ${d.source.toLowerCase()}, ${end}.`;
  }
  const over = (e) => focus(e.target.closest?.('[data-id]')?.dataset.id);
  box.addEventListener('pointerover', over);
  box.addEventListener('pointerdown', over);
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') focus(null); });

  chase.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('reset' in b.dataset) {
      deals.forEach((d, i) => { d.cash = DEALS[i].cash; });
      render(); focus(null);
    } else {
      const d = deals.find((x) => x.id === b.dataset.id);
      d.cash = 'paid';
      render(); focus(d.id);
    }
    chase.querySelector('button')?.focus({ preventScroll: true });
  });
  chase.addEventListener('pointerover', (e) => { const id = e.target.closest('[data-id]')?.dataset.id; if (id) focus(id); });
  chase.addEventListener('pointerleave', () => focus(null));

  new ResizeObserver(render).observe(box);
  render();
}
