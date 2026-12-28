# Fund finance tools

**Three interactive models of how private equity funds work.** I prepared partnership returns for private equity funds at PwC, and built these to make the mechanics visible: move an input and watch the numbers change.

| | |
|---|---|
| ![Waterfall](docs/waterfall.png) | **[Waterfall](waterfall/)**<br>How each dollar is split between investors and the fund manager: return of capital, preferred return, catch-up and carry. Compares American and European structures and shows when a clawback is owed. |
| ![J-curve](docs/j-curve.png) | **[J-curve builder](j-curve/)**<br>Mix ten fund strategies and start years, then see cash go out and come back over 15 years. Calculates IRR, TVPI and DPI, checks concentration limits and exports to Excel. |
| ![Three-statement](docs/three-statement.png) | **[Three-statement model](three-statement/)**<br>A linked income statement, cash flow statement, balance sheet and debt schedule, with a cash sweep, a revolver and loan covenant checks. |

## Run it

No build step. Start any static server in this folder and open the page:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## Test it

```bash
npm test   # needs Node.js 20 or newer, nothing to install
```

The math sits in a `model.js` file in each folder, apart from the page code, so the tests can check it directly:

- The balance sheet balances for 2,000 random sets of assumptions.
- The waterfall never loses or creates a dollar, and matches an example worked by hand.
- IRR matches known answers.

## Limits

These are teaching models. The preferred return is a flat percentage, not accrued from the date of each capital call, and the J-curves are stylized shapes, not benchmark data. Their early dips are deeper than a typical real fund's, because the model builds value slowly instead of holding new investments at cost. All companies and figures are made up. Not investment advice.

I built these with Claude.
