# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/dayswork03-cyber/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/dayswork03-cyber/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar. It reads a sealed DefiLlama snapshot of 758 protocols, works out which ones still record no token and are not a wrapped, staked or bridged product of one that already trades, and ranks the 198 launch candidates by implied launch value.

The model (comps-2) is one formula for every row — implied = TVL × base × growth × maturity — whose constants are **fitted at run time to the 128 already-trading protocols that carry a market cap**: a deterministic grid search picks the growth/maturity shape with the smallest median absolute log error on those comps, and base is their median market value per TVL dollar after the shape's adjustments (on this snapshot: base 0.248979, growth_weight 1, maturity_floor 0.4, maturity_range 1). The model is validated the way it is fitted, and the numbers ship in the dashboard's data: leave-one-out over the 128 comps gives a median absolute log error of **1.542** (25.8% predicted within ×2), against **1.6233** for the naive TVL-times-flat-median baseline measured the same way; a walk-forward split (fit on the 64 oldest-listed comps, scored on the 64 newest) gives **1.6754** (25.0% within ×2). Each value is therefore shown as a range — the fit's residual interquartile range, ×0.2265 to ×4.7087 — because TVL alone prices a launch loosely, and the board says so. Each row also carries launch odds: the smoothed share of protocols in its age and TVL band that already have a token. All 758 protocols are accounted for: 198 ranked candidates, 144 pre-token records excluded by the brief's own definition (versioned pools, wrapped/staked/bridged and exchange products), and 416 already trading (the dashboard's Live view shows the 24 largest). Every ranked protocol carries a step-by-step farm plan derived from its own record. The static dashboard (no network, no framework) shows the ranked board with search and filters, a detail view per protocol that recomputes its value from the shipped constants — the same number board.json carries — and the model's workings.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=v661d961&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
