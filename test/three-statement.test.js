const test = require('node:test');
const assert = require('node:assert');
const { computeSeries, DEFAULT_ASSUMPTIONS } = require('../three-statement/model.js');

// The slider limits on the page, so the test covers everything a user can choose.
const RANGE = {
  growth: [-0.1, 0.2], cogsPct: [0.35, 0.85], sgaPct: [0.05, 0.35], daPct: [0.01, 0.12], capexPct: [0.01, 0.16],
  arPct: [0.04, 0.26], invPct: [0, 0.26], apPct: [0.02, 0.2], taxPct: [0, 0.4],
  tlRate: [0.02, 0.16], rcRate: [0.02, 0.16], mandAmort: [0, 12], sweepPct: [0, 1],
};
let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('balance sheet balances in the base case', () => {
  for (const y of computeSeries(DEFAULT_ASSUMPTIONS)) assert.ok(Math.abs(y.balanceCheck) < 1e-6, y.year);
});

test('balance sheet balances for 2,000 random sets of assumptions', () => {
  for (let i = 0; i < 2000; i++) {
    const a = Object.fromEntries(Object.entries(RANGE).map(([k, [lo, hi]]) => [k, lo + rand() * (hi - lo)]));
    for (const y of computeSeries(a)) assert.ok(Math.abs(y.balanceCheck) < 1e-6, `${y.year} ${JSON.stringify(a)}`);
  }
});

test('debt never goes negative and ending cash matches the cash flow statement', () => {
  const m = computeSeries({ ...DEFAULT_ASSUMPTIONS, sweepPct: 1, growth: 0.2 });
  for (const y of m.slice(1)) {
    assert.ok(y.termLoan >= -1e-9 && y.revolver >= -1e-9);
    assert.ok(Math.abs(y.begCash + y.cfo + y.cfi + y.cff - y.cash) < 1e-9);
  }
});
