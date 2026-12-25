// Checks the page's maths against the figures saved in the original workbooks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { forecast, value, market, kiosk, DEALS } from '../js/model.js';

const near = (actual, expected, slack = 1) =>
  assert.ok(Math.abs(actual - expected) <= slack, `${actual} is not ${expected}`);

test('uptrend forecast matches the income statement', () => {
  const y = forecast('up');
  [122967184, 141412262, 169694714, 207027551, 258784439].forEach((v, i) => near(y[i].revenue, v));
  [77384478, 89011848, 106822917, 130315495, 162933653].forEach((v, i) => near(y[i].net, v));
});

test('downtrend forecast matches the valuation sheet', () => {
  const y = forecast('down');
  [3023652, 3310213, 3531192, 3665426, 3771265].forEach((v, i) => near(y[i].operating, v));
  [2237502, 2449557, 2613082, 2712415, 2790736].forEach((v, i) => near(y[i].net, v));
});

test('valuations match in both scenarios', () => {
  const up = value('up', 0.1, 0.03);
  near(up.years, 414346891, 2); near(up.terminal, 2397452329, 20); near(up.ev, 1902976163, 20);
  const down = value('down', 0.1, 0.02);
  near(down.years, 9607211); near(down.terminal, 35581885, 2); near(down.ev, 31700762, 2);
});

test('market sizing matches', () => {
  const all = market('all');
  near(all.tam, 5444760000); near(all.sam, 2357904000); near(all.som, 280790400);
});

test('kiosk profit and payback match, and break-even really breaks even', () => {
  const k = kiosk({ cups: 7000, price: 14, costs: 1 });
  near(k.profit, 22900, 0.01); near(k.payback, 8.7336, 0.001);
  assert.equal(k.breakEven, 4755);
  assert.equal(k.breakEvenDaily, 159);
  assert.ok(kiosk({ cups: 4755, price: 14, costs: 1 }).profit >= 0);
  assert.ok(kiosk({ cups: 4754, price: 14, costs: 1 }).profit < 0);
});

test('pipeline totals match the dashboards', () => {
  const total = (f) => DEALS.filter(f).reduce((a, d) => a + d.value, 0);
  assert.equal(total((d) => d.stage === 'won'), 565);
  assert.equal(total((d) => d.cash === 'overdue'), 200);
  assert.equal(total((d) => d.days > 30), 115);
});
