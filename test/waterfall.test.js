const test = require('node:test');
const assert = require('node:assert');
const { splitProceeds } = require('../waterfall/model.js');
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${a} vs ${b}`);
const terms = { contrib: 50e6, prefRate: 0.08, catchupShare: 1, carry: 0.2 };

test('hand-worked example: $92M on $50M contributed', () => {
  const r = splitProceeds({ ...terms, proceeds: 92e6 });
  close(r.roc, 50e6);
  close(r.pref, 4e6);
  close(r.catchupGP, 1e6); // 20% of (4M pref + 1M catch-up)
  close(r.carryGP, 7.4e6); // 20% of the last 37M
  close(r.totalGP, 8.4e6); // 20% of 42M total profit
});

test('no dollar is lost or created', () => {
  for (let p = 0; p <= 200e6; p += 7.3e6)
    for (const catchupShare of [0.5, 0.8, 1])
      for (const carry of [0.1, 0.2, 0.3]) {
        const r = splitProceeds({ ...terms, catchupShare, carry, proceeds: p });
        close(r.totalLP + r.totalGP, p);
      }
});

test('GP gets nothing until capital and the preferred return are paid', () => {
  close(splitProceeds({ ...terms, proceeds: 54e6 }).totalGP, 0);
  assert.ok(splitProceeds({ ...terms, proceeds: 54.1e6 }).totalGP > 0);
});

test('after catch-up the GP holds exactly its carry share of profit', () => {
  const r = splitProceeds({ ...terms, catchupShare: 0.6, carry: 0.25, proceeds: 150e6 });
  close(r.totalGP / 100e6, 0.25);
});
