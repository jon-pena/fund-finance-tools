// =============================================================
// STRATEGY DEFINITIONS
// Params drive three cumulative curves per strategy, normalized
// to committed capital = 1.0:
//   called : cumulative capital called (paid-in), 0 -> ~1.0
//   dist   : cumulative distributions (feeds DPI)
//   nav    : unrealized value remaining (feeds RVPI)
// Net cash (the classic J-curve) = dist + nav - called.
// =============================================================
const STRATEGIES = {
  buyout: {
    label: "Large-Cap Buyout", short: "Buyout", accent: "#1f6f5c",
    callYears: 4, troughYear: 3, distStart: 4, terminalMOIC: 2.0,
    companies: ["Meridian Industrial Holdings", "Camberwell Foods Group", "Atlas Facility Services", "Northbridge Software Co.", "Vantage Packaging Corp."],
  },
  core: {
    label: "Core PE (long-hold)", short: "Core PE", accent: "#3a7ca5",
    callYears: 4, troughYear: 3, distStart: 4, terminalMOIC: 1.8,
    companies: ["Steadwell Utilities Co.", "Fairhaven Water Systems", "Longmoor Toll Roads", "Cornerstone Data Centers", "Perennial Logistics"],
  },
  energy: {
    label: "Energy PE", short: "Energy", accent: "#e07a2f",
    callYears: 4, troughYear: 3, distStart: 4, terminalMOIC: 1.9,
    companies: ["Halden Midstream", "Solaris Grid Partners", "Windmere Renewables", "Cascade Power Holdings", "Ironline Energy Storage"],
  },
  asia: {
    label: "Asia Buyout", short: "Asia PE", accent: "#c1121f",
    callYears: 4, troughYear: 3, distStart: 4, terminalMOIC: 2.1,
    companies: ["Pan-Asia Consumer Co.", "Sakura Manufacturing", "Meridian India Services", "Straits Digital Group", "Anhui Industrial Holdings"],
  },
  growth: {
    label: "Growth Equity", short: "Growth", accent: "#2d7dd2",
    callYears: 3, troughYear: 2.5, distStart: 3, terminalMOIC: 2.4,
    companies: ["Helio Health Data", "Quill Commerce Platform", "Brightwave Fintech", "Terra Logistics AI", "Nimbus Cyber Labs"],
  },
  venture: {
    label: "Venture / VC", short: "Venture", accent: "#9b5de5",
    callYears: 3, troughYear: 3, distStart: 4, terminalMOIC: 2.9,
    companies: ["Kestrel Robotics", "Lumen Bio Therapeutics", "Orbital Sensing Inc.", "Fathom Quantum", "Verdant AgTech"],
  },
  infra: {
    label: "Infrastructure", short: "Infra", accent: "#f4a259",
    callYears: 4, troughYear: 2, distStart: 3, terminalMOIC: 1.8,
    companies: ["Harbor Point Terminals", "Cascade Water Utility", "Ironline Rail Assets", "Beacon Fiber Networks", "Summit Transmission"],
  },
  realestate: {
    label: "Real Estate", short: "Real Estate", accent: "#8d6a3f",
    callYears: 3, troughYear: 2, distStart: 3, terminalMOIC: 1.7,
    companies: ["Copperfield Multifamily", "Grandview Logistics Park", "Beacon Office Holdings", "Sundial Retail", "Marlow Industrial Estates"],
  },
  credit: {
    label: "Private Credit", short: "Credit", accent: "#5c6b73",
    callYears: 2, troughYear: 1.5, distStart: 1, terminalMOIC: 1.4,
    companies: ["Sentinel Direct Lending", "Oakmoor Mezzanine", "Ridgeway Senior Debt", "Halcyon Special Situations", "Pinecrest Distressed"],
  },
  secondaries: {
    label: "Secondaries", short: "Secondaries", accent: "#e0a458",
    callYears: 2, troughYear: 1, distStart: 1, terminalMOIC: 1.6,
    companies: ["LP Interest Pool A", "GP-Led Continuation Vehicle", "Diversified Vintage Basket", "Structured Secondary SPV", "Tail-End Portfolio Buy"],
  },
};

const KEYS = Object.keys(STRATEGIES);
const HORIZON = 15; // years, long enough to fit late vintages

const SCENARIOS = {
  base:     { label: "Base",     moic: 1.0 },
  upside:   { label: "Upside",   moic: 1.25 },
  downside: { label: "Downside", moic: 0.7 },
};

// Illiquid / long-J-curve strategies (used for the mitigation comparison)
const ILLIQUID = new Set(["buyout", "core", "energy", "asia", "growth", "venture", "infra", "realestate"]);

// Build cumulative curves for one strategy on its own fund clock (t = years since vintage).
// Three curves, all normalized to committed capital = 1.0:
//   called  : cumulative capital called (paid-in). Ramps to ~1.0x over callYears, then flat.
//   dist    : cumulative distributions. Starts after distStart, climbs toward terminalMOIC.
//   nav     : unrealized value = gross value created so far, minus what's been distributed.
//
// Key mechanic: "gross value" is the total value the fund has built (realized + unrealized).
// It ramps up on an S-curve that peaks mid-life ABOVE 1.0x — the fund marks its portfolio
// above cost before selling. NAV = grossValue - dist, so NAV rises above called capital in
// the mid-years (the fund is "in the money" on paper), then bleeds down to ~0 as holdings
// are realized and the value converts into distributions.
function buildStrategyCurves(s, scenario) {
  const terminalMOIC = 1 + (s.terminalMOIC - 1) * SCENARIOS[scenario].moic;
  // Value is fully built by ~70% of the fund life; distributions then carry it out to the horizon.
  const valueBuiltBy = Math.max(s.distStart + 2, HORIZON * 0.65);
  const called = [], dist = [], nav = [];
  for (let t = 0; t <= HORIZON; t++) {
    // Cumulative called: ease-out ramp to 1.0x over callYears, flat thereafter.
    const c = t >= s.callYears ? 1 : 1 - Math.pow(1 - t / s.callYears, 1.5);

    // Cumulative distributions: begin after distStart, climb toward terminalMOIC (ease-out).
    let d = 0;
    if (t > s.distStart) {
      const dt = Math.min(1, (t - s.distStart) / (HORIZON - s.distStart));
      d = terminalMOIC * (1 - Math.pow(1 - dt, 1.8));
    }

    // Gross value created so far: S-curve from 0 up to terminalMOIC, reaching it by valueBuiltBy.
    // Ramps faster than distributions so unrealized value accumulates first, then gets realized.
    const gt = Math.min(1, t / valueBuiltBy);
    const grossValue = terminalMOIC * (3 * gt * gt - 2 * gt * gt * gt); // smoothstep S-curve

    // NAV = value built but not yet distributed. Can (and should) exceed called capital mid-life.
    const n = Math.max(0, grossValue - d);

    called.push(c); dist.push(d); nav.push(n);
  }
  return { called, dist, nav };
}

// Annualized IRR from a series of annual net cash flows (index = year).
// Terminal NAV should be folded into the final flow as a "liquidating distribution"
// so the IRR reflects total value, not just realized cash.
// Solves NPV(r)=0 via Newton's method with a bisection fallback for robustness.
function computeIRR(flows) {
  const nonZero = flows.some((f) => f !== 0);
  if (!nonZero) return null;
  const npv = (r) => flows.reduce((acc, cf, t) => acc + cf / Math.pow(1 + r, t), 0);
  const dnpv = (r) => flows.reduce((acc, cf, t) => acc - (t * cf) / Math.pow(1 + r, t + 1), 0);

  // Newton
  let r = 0.1;
  for (let i = 0; i < 60; i++) {
    const f = npv(r), d = dnpv(r);
    if (Math.abs(d) < 1e-9) break;
    const next = r - f / d;
    if (!isFinite(next)) break;
    if (Math.abs(next - r) < 1e-7) { r = next; break; }
    r = next;
  }
  if (isFinite(r) && r > -0.999 && Math.abs(npv(r)) < 1e-4) return r;

  // Bisection fallback over a wide bracket
  let lo = -0.9, hi = 5.0, flo = npv(lo), fhi = npv(hi);
  if (flo * fhi > 0) return null; // no sign change -> no real root in range
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2, fm = npv(mid);
    if (Math.abs(fm) < 1e-6) return mid;
    if (flo * fm < 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
  }
  return (lo + hi) / 2;
}
if (typeof module !== 'undefined') module.exports = { STRATEGIES, KEYS, HORIZON, SCENARIOS, ILLIQUID, buildStrategyCurves, computeIRR };
