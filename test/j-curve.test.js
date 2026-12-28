const test = require('node:test');
const assert = require('node:assert');
const { STRATEGIES, SCENARIOS, HORIZON, buildStrategyCurves, computeIRR } = require('../j-curve/model.js');

test('IRR matches known answers', () => {
  assert.ok(Math.abs(computeIRR([-100, 110]) - 0.1) < 1e-6);
  assert.ok(Math.abs(computeIRR([-100, 0, 0, 0, 0, 200]) - (2 ** 0.2 - 1)) < 1e-6);
  assert.equal(computeIRR([0, 0, 0]), null);
});

for (const [key, s] of Object.entries(STRATEGIES))
  for (const sc of Object.keys(SCENARIOS))
    test(`${key} / ${sc}: calls reach 100%, payouts only rise, value ends fully paid out`, () => {
      const { called, dist, nav } = buildStrategyCurves(s, sc);
      assert.equal(called[HORIZON], 1);
      for (let t = 1; t <= HORIZON; t++) assert.ok(dist[t] >= dist[t - 1] && called[t] >= called[t - 1]);
      assert.ok(Math.abs(dist[HORIZON] - (1 + (s.terminalMOIC - 1) * SCENARIOS[sc].moic)) < 1e-9);
      assert.ok(Math.abs(nav[HORIZON]) < 1e-9);
    });
