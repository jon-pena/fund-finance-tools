// Splits fund proceeds through the four tiers of a private equity waterfall:
// return of capital, preferred return, GP catch-up, then the carry split.
function splitProceeds({ contrib, prefRate, catchupShare, carry, proceeds }) {
  let remaining = proceeds;

  const roc = Math.min(remaining, contrib);
  remaining -= roc;

  const prefAmt = contrib * prefRate;
  const pref = Math.min(remaining, prefAmt);
  remaining -= pref;

  // Catch-up runs until the GP holds its target share of all profit paid so far.
  const catchupTotal = catchupShare > carry ? (carry * pref) / (catchupShare - carry) : 0;
  const catchup = Math.min(remaining, catchupTotal);
  remaining -= catchup;
  const catchupGP = catchup * catchupShare;
  const catchupLP = catchup * (1 - catchupShare);

  const carryGP = remaining * carry;
  const carryLP = remaining * (1 - carry);

  return {
    roc, pref, prefAmt, catchup, catchupTotal, catchupGP, catchupLP, carryGP, carryLP,
    totalLP: roc + pref + catchupLP + carryLP,
    totalGP: catchupGP + carryGP,
  };
}

if (typeof module !== 'undefined') module.exports = { splitProceeds };
