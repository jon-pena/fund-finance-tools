// Income statement, cash flow, balance sheet and debt schedule for a leveraged borrower.
// Plain functions with no page code, so test/ can check them.

const YEARS = ["2025A", "2026E", "2027E", "2028E", "2029E", "2030E"];

const HIST = {
  revenue: 300.0, cogs: 186.0, sga: 54.0, da: 18.0, interest: 15.0, tax: 6.25,
  cash: 20.0, ar: 36.0, inv: 30.0, oca: 4.5, ppe: 150.0,
  ap: 27.0, accrued: 9.0, revolver: 0.0, termLoan: 200.0,
  tlRate: 0.075, rcRate: 0.080,
};

const FIXED = {
  ocaPct: 0.015,
  accruedPct: 0.03,
  rcCommitment: 50.0,
  maxLevSchedule: [4.50, 4.25, 4.00, 3.75, 3.50],
  minCoverage: 2.00,
};

const DEFAULT_ASSUMPTIONS = {
  growth: 0.045, cogsPct: 0.62, sgaPct: 0.18, daPct: 0.06, capexPct: 0.065,
  arPct: 0.12, invPct: 0.10, apPct: 0.09, taxPct: 0.25,
  tlRate: 0.075, rcRate: 0.080, mandAmort: 2.0, sweepPct: 0.75,
};

function computeSeries(a) {
  const model = [];
  const gp0 = HIST.revenue - HIST.cogs;
  const ebitda0 = gp0 - HIST.sga;
  const ebit0 = ebitda0 - HIST.da;
  const ebt0 = ebit0 - HIST.interest;
  const ni0 = ebt0 - HIST.tax;
  const tca0 = HIST.cash + HIST.ar + HIST.inv + HIST.oca;
  const ta0 = tca0 + HIST.ppe;
  const tcl0 = HIST.ap + HIST.accrued;
  const tliab0 = tcl0 + HIST.revolver + HIST.termLoan;
  const equity0 = ta0 - tliab0;
  const tle0 = tliab0 + equity0;
  const totalDebt0 = HIST.revolver + HIST.termLoan;
  const netDebt0 = totalDebt0 - HIST.cash;

  model.push({
    year: YEARS[0], isHist: true,
    revenue: HIST.revenue, growthPct: null, cogs: HIST.cogs, gp: gp0, gmPct: gp0 / HIST.revenue,
    sga: HIST.sga, ebitda: ebitda0, ebitdaPct: ebitda0 / HIST.revenue, da: HIST.da,
    ebit: ebit0, interest: HIST.interest, ebt: ebt0, tax: HIST.tax, ni: ni0,
    cfoNi: null, cfoDa: null, cfoNwc: null, cfo: null, capex: null, cfi: null,
    cfsMand: null, cfsSweep: null, cfsDraw: null, cff: null, netChange: null, begCash: null,
    cash: HIST.cash, ar: HIST.ar, inv: HIST.inv, oca: HIST.oca, tca: tca0, ppe: HIST.ppe, ta: ta0,
    ap: HIST.ap, accrued: HIST.accrued, tcl: tcl0, revolver: HIST.revolver, termLoan: HIST.termLoan,
    tliab: tliab0, begEquity: null, niAdd: null, equity: equity0, tle: tle0, balanceCheck: ta0 - tle0,
    tlBeg: null, tlMand: null, tlSweep: null, tlEnd: HIST.termLoan, tlRate: HIST.tlRate, tlInt: null,
    rcBeg: null, rcDraw: null, rcEnd: HIST.revolver, rcRate: HIST.rcRate, rcInt: null,
    totInt: HIST.interest, cafs: null,
    totalDebt: totalDebt0, netDebt: netDebt0,
    leverage: totalDebt0 / ebitda0, netLev: netDebt0 / ebitda0, coverage: ebitda0 / HIST.interest,
    maxLevCovenant: null, minCovCovenant: null, levPass: null, covPass: null, rcBreach: false,
  });

  for (let i = 1; i <= 5; i++) {
    const prev = model[i - 1];
    const revenue = prev.revenue * (1 + a.growth);
    const cogs = revenue * a.cogsPct;
    const gp = revenue - cogs;
    const sga = revenue * a.sgaPct;
    const ebitda = gp - sga;
    const da = revenue * a.daPct;
    const ebit = ebitda - da;

    const tlBeg = prev.termLoan;
    const rcBeg = prev.revolver;
    const tlInt = tlBeg * a.tlRate;
    const rcInt = rcBeg * a.rcRate;
    const interest = tlInt + rcInt;

    const ebt = ebit - interest;
    const tax = ebt * a.taxPct;
    const ni = ebt - tax;

    const ar = revenue * a.arPct;
    const inv = revenue * a.invPct;
    const oca = revenue * FIXED.ocaPct;
    const ap = revenue * a.apPct;
    const accrued = revenue * FIXED.accruedPct;

    const nwcCur = ar + inv + oca - ap - accrued;
    const nwcPrev = prev.ar + prev.inv + prev.oca - prev.ap - prev.accrued;
    const cfoNwc = -(nwcCur - nwcPrev);
    const cfo = ni + da + cfoNwc;

    const capex = revenue * a.capexPct;
    const cfi = -capex;

    const tlMand = Math.min(tlBeg, a.mandAmort);
    const cafs = cfo - capex - tlMand;

    let rcDraw;
    if (cafs < 0) { rcDraw = -cafs; } else { rcDraw = -Math.min(rcBeg, cafs); }
    const rcEnd = rcBeg + rcDraw;
    const rcBreach = rcEnd > FIXED.rcCommitment + 1e-9;

    const cashAfterRevolver = Math.max(cafs + rcDraw, 0);
    const tlAfterMand = tlBeg - tlMand;
    const tlSweep = Math.min(tlAfterMand, a.sweepPct * cashAfterRevolver);
    const tlEnd = tlAfterMand - tlSweep;

    const cfsMand = -tlMand;
    const cfsSweep = -tlSweep;
    const cff = cfsMand + cfsSweep + rcDraw;
    const netChange = cfo + cfi + cff;
    const begCash = prev.cash;
    const cash = begCash + netChange;

    const ppe = prev.ppe + capex - da;
    const tca = cash + ar + inv + oca;
    const ta = tca + ppe;
    const tcl = ap + accrued;
    const tliab = tcl + rcEnd + tlEnd;
    const begEquity = prev.equity;
    const equity = begEquity + ni;
    const tle = tliab + equity;
    const balanceCheck = ta - tle;

    const totInt = tlInt + rcInt;
    const totalDebt = rcEnd + tlEnd;
    const netDebt = totalDebt - cash;
    const leverage = ebitda > 0 ? totalDebt / ebitda : null;
    const netLev = ebitda > 0 ? netDebt / ebitda : null;
    const coverage = interest > 1e-9 ? ebitda / interest : null;

    const maxLevCovenant = FIXED.maxLevSchedule[i - 1];
    const minCovCovenant = FIXED.minCoverage;
    const levPass = leverage !== null ? leverage <= maxLevCovenant + 1e-9 : null;
    const covPass = coverage !== null ? coverage >= minCovCovenant - 1e-9 : null;

    model.push({
      year: YEARS[i], isHist: false,
      revenue, growthPct: revenue / prev.revenue - 1, cogs, gp, gmPct: gp / revenue,
      sga, ebitda, ebitdaPct: ebitda / revenue, da, ebit, interest, ebt, tax, ni,
      cfoNi: ni, cfoDa: da, cfoNwc, cfo, capex, cfi,
      cfsMand, cfsSweep, cfsDraw: rcDraw, cff, netChange, begCash,
      cash, ar, inv, oca, tca, ppe, ta,
      ap, accrued, tcl, revolver: rcEnd, termLoan: tlEnd,
      tliab, begEquity, niAdd: ni, equity, tle, balanceCheck,
      tlBeg, tlMand, tlSweep, tlEnd, tlRate: a.tlRate, tlInt,
      rcBeg, rcDraw, rcEnd, rcRate: a.rcRate, rcInt,
      totInt, cafs,
      totalDebt, netDebt, leverage, netLev, coverage,
      maxLevCovenant, minCovCovenant, levPass, covPass, rcBreach,
    });
  }
  return model;
}
if (typeof module !== 'undefined') module.exports = { YEARS, HIST, FIXED, DEFAULT_ASSUMPTIONS, computeSeries };
