// The maths behind every number on the page. No DOM in here, so it can be
// tested against the original workbooks: node --test tests/

export const YEARS = [2023, 2024, 2025, 2026, 2027];

// Livemed scenario drivers, from "Dynamic Financial Statement Scenario Analysis"
export const SCENARIOS = {
  up: {
    growth: [0, 0.15, 0.2, 0.22, 0.25],
    tax: 0.19,
    terminalGrowth: 0.03,
    chat: { sites: 78, users: 600, price: 15.99 },
    telemedicine: { sites: 62, packages: [3500, 7200, 8000] },
    outpatient: { sites: 58, perDay: 2800 },
    physician: { sites: 48, perEncounter: 200, encountersPerDay: 10 },
    nursing: { sites: 72, encountersPerMonth: 120, perEncounter: 145 },
  },
  down: {
    growth: [0, 0.09, 0.07, 0.05, 0.03],
    tax: 0.26,
    terminalGrowth: 0.02,
    chat: { sites: 22, users: 150, price: 9.99 },
    telemedicine: { sites: 13, packages: [1000, 1500, 7000] },
    outpatient: { sites: 11, perDay: 500 },
    physician: { sites: 8, perEncounter: 45, encountersPerDay: 5 },
    nursing: { sites: 4, encountersPerMonth: 75, perEncounter: 72 },
  },
};

const OPEX = [164800, 165200, 187500, 239200, 250500];
const sum = (list) => list.reduce((a, b) => a + b, 0);

export function forecast(key) {
  const s = SCENARIOS[key];
  const chat = s.chat.sites * s.chat.users * s.chat.price * 12;
  const physician = s.physician.sites * s.physician.perEncounter * s.physician.encountersPerDay * 365;
  const base =
    chat +
    physician +
    (s.telemedicine.sites / 3) * sum(s.telemedicine.packages) * 12 +
    s.outpatient.sites * s.outpatient.perDay * 365 +
    s.nursing.sites * s.nursing.encountersPerMonth * s.nursing.perEncounter * 12;
  const cogs = chat * 0.5 + physician * 0.65;

  let scale = 1;
  return YEARS.map((year, i) => {
    scale *= 1 + s.growth[i];
    const revenue = base * scale;
    const operating = revenue - cogs * scale - OPEX[i];
    return { year, revenue, operating, net: operating * (1 - s.tax) };
  });
}

export function dcf(flows, rate, growth) {
  const years = sum(flows.map((f, i) => f / (1 + rate) ** (i + 1)));
  const last = flows[flows.length - 1];
  const terminal = (last * (1 + growth)) / (rate - growth);
  const terminalPv = terminal / (1 + rate) ** flows.length;
  return { years, terminal, terminalPv, ev: years + terminalPv };
}

const FLOWS = {
  up: forecast('up').map((y) => y.net),
  down: forecast('down').map((y) => y.net),
};
export const value = (key, rate, growth) => dcf(FLOWS[key], rate, growth);

// Annual customer revenue, USD, from the "TAM,SAM,SOM" sheet
const HOSPITALS = 3644760000;
const NURSING = 1800000000;
export function market(segment) {
  const h = segment === 'nursing' ? 0 : HOSPITALS;
  const n = segment === 'hospitals' ? 0 : NURSING;
  return { tam: h + n, sam: h * 0.4 + n * 0.5, som: h * 0.4 * 0.1 + n * 0.5 * 0.15 };
}

// Coffee kiosk, SAR per month, from "Financial Viability Worksheet"
export const BILLS = [
  { key: 'rent', name: 'Rent', cost: 18000 },
  { key: 'salaries', name: 'Salaries', cost: 22500 },
  { key: 'utilities', name: 'Utilities', cost: 4500 },
  { key: 'marketing', name: 'Marketing', cost: 3500 },
];
export const CUP_COST = 3.8; // beans 1.2, labour 1.0, milk 0.9, sugar and cup 0.7
export const SETUP = 200000;
export const DAYS = 30;

export function kiosk({ cups, price, costs }) {
  const margin = price - CUP_COST * costs;
  const fixed = sum(BILLS.map((b) => b.cost)) * costs;
  const profit = cups * margin - fixed;
  // How many cups a day each bill takes, counted in order so whole cups add up
  let running = 0;
  let before = 0;
  const bills = BILLS.map((b) => {
    running += (b.cost * costs) / DAYS / margin;
    const upTo = Math.ceil(running - 1e-9);
    const row = { ...b, cost: b.cost * costs, from: before, to: upTo };
    before = upTo;
    return row;
  });
  return {
    margin, fixed, profit, bills,
    breakEven: Math.ceil(fixed / margin - 1e-9),
    breakEvenDaily: before,
    payback: profit > 0 ? SETUP / profit : Infinity,
  };
}

// Ten deals behind the sales and receivables dashboards, SAR thousands.
// Client names are left out on purpose.
export const DEALS = [
  { id: 'ID-101', source: 'Inbound', stage: 'won', value: 45, cash: 'paid' },
  { id: 'ID-106', source: 'Inbound', stage: 'won', value: 85, cash: 'overdue', days: 15 },
  { id: 'ID-110', source: 'Inbound', stage: 'won', value: 150, cash: 'paid' },
  { id: 'ID-108', source: 'Inbound', stage: 'lost', value: 95 },
  { id: 'ID-102', source: 'Cold outreach', stage: 'won', value: 75, cash: 'overdue', days: 45 },
  { id: 'ID-107', source: 'Cold outreach', stage: 'won', value: 50, cash: 'paid' },
  { id: 'ID-104', source: 'Sales outreach', stage: 'won', value: 120, cash: 'paid' },
  { id: 'ID-109', source: 'Partner', stage: 'won', value: 40, cash: 'overdue', days: 60 },
  { id: 'ID-105', source: 'Partner', stage: 'open', value: 60 },
  { id: 'ID-103', source: 'Door to door', stage: 'lost', value: 30 },
];
