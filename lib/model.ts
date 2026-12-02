// The token radar's model: one snapshot of the protocol universe in, one ranked board out.
//
// This entry's model ("comps-2") values a pre-token protocol from the market's own evidence in the
// same snapshot, not from a flat guess:
//
//   1. COMPS. Every protocol that already trades a token and carries a market cap is a comparable:
//      its market value per dollar of TVL (mcap_usd / tvl_usd) is the market's own pricing of a
//      launched protocol. Per-category distributions of that ratio are kept as evidence (the
//      dashboard's data carries them, shrunk toward the global median in log space with weight
//      n / (n + 4) and clamped to [0.02, 3.0] so one tiny-TVL outlier cannot poison a category).
//   2. FIT. The headline value uses ONE formula for every row, fitted to the comps at run time:
//        implied = TVL x base x growth x maturity
//        growth   = 1 + clamp(change_7d, -60, 120) / 100 x growth_weight
//        maturity = maturity_floor + min(age_days, 1095) / 1095 x maturity_range
//        (age unknown: 365 days)
//      A deterministic grid search over (growth_weight, maturity_floor, maturity_range) picks the
//      shape whose median absolute log error on the comps is smallest; base is then the median of
//      mcap / (TVL x growth x maturity) over the comps. The dashboard recomputes every row from
//      these same fitted constants, so the page and board.json carry the same arithmetic.
//   3. VALIDATION, measured on the comps and shipped in the dashboard's data: leave-one-out (each
//      comp re-valued with a base refitted without it) and a walk-forward split (fit on the older
//      half by listing date, scored on the newer half). The board's range per row is the fit's own
//      residual interquartile range: implied x [q1, q3] of actual / predicted over the comps.
//   4. LAUNCH ODDS. Each row also carries launch_odds: the Laplace-smoothed share of protocols in
//      the same age band and TVL band of this snapshot that already have a token — a cross-
//      sectional propensity from the snapshot itself, not a forecast.
//   5. COVERAGE. The board ranks EVERY rankable pre-token protocol in the snapshot, the
//      watchlist's 40 first-class among them. Nothing is capped for tidiness.
//
// No protocol name is ever special-cased: the same fitted function scores every row, and every
// fitted constant is stated in the dashboard's model section.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  shrink_k: number;
  multiple_min: number;
  multiple_max: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
}

export const MODEL: ModelConstants = {
  shrink_k: 4,
  multiple_min: 0.02,
  multiple_max: 3.0,
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'comps-2';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** One category's comp distribution, after shrinkage: the multiples this model actually uses. */
export interface CategoryStats {
  category: string;
  peers: number;
  raw_median: number | null;
  multiple: number;
  multiple_low: number;
  multiple_high: number;
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  launch_odds: number;
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's view of one row: the board row plus the range and the evidence behind it. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  launch_odds: number;
  multiple: number;
  peer_count: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  watchlist: boolean;
  farm_verdict: string;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** The fitted constants the dashboard itself runs: the page recomputes every row from these. */
export interface PageModel {
  base_multiple: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
}

/** How the fitted model did on the protocols whose value the market already states. */
export interface ValidationStats {
  comps: number;
  loo_median_abs_log_err: number;
  loo_within_2x: number;
  baseline_loo_median_abs_log_err: number;
  wf_train: number;
  wf_test: number;
  wf_median_abs_log_err: number;
  wf_within_2x: number;
  interval_low_factor: number;
  interval_high_factor: number;
}

/** Everything the dashboard needs: the board, the live set, the comps, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: PageModel;
  validation: ValidationStats;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  protocol_total: number;
  pretoken_total: number;
  global_peers: number;
  global_median: number;
  categories: CategoryStats[];
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

const round6 = (n: number): number => Math.round(n * 1e6) / 1e6;

function clampMultiple(n: number, model: ModelConstants): number {
  return Math.min(model.multiple_max, Math.max(model.multiple_min, n));
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** A quantile of a sorted array by linear interpolation on index p x (n - 1). Deterministic. */
function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0]!;
  const at = p * (sorted.length - 1);
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  if (lo === hi) return sorted[lo]!;
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (at - lo);
}

interface RawStats {
  n: number;
  median: number;
  q1: number;
  q3: number;
}

function rawStats(ratios: number[]): RawStats {
  const sorted = [...ratios].sort((a, b) => a - b);
  return { n: sorted.length, median: quantile(sorted, 0.5), q1: quantile(sorted, 0.25), q3: quantile(sorted, 0.75) };
}

/** Shrink one category figure toward the global one in log space, then clamp. */
function shrink(value: number, global: number, n: number, model: ModelConstants): number {
  if (n === 0) return clampMultiple(global, model);
  const w = n / (n + model.shrink_k);
  return clampMultiple(Math.exp(w * Math.log(Math.max(value, 1e-9)) + (1 - w) * Math.log(Math.max(global, 1e-9))), model);
}

/** The comp evidence: per-category distributions plus the global one, built from valued protocols. */
export function compStats(snapshot: Snapshot, model: ModelConstants = MODEL): { global: RawStats; byCategory: Map<string, RawStats> } {
  const all: number[] = [];
  const per = new Map<string, number[]>();
  for (const p of snapshot.protocols) {
    if (p.mcap_usd === null || p.tvl_usd <= 0) continue;
    const ratio = p.mcap_usd / p.tvl_usd;
    if (!Number.isFinite(ratio) || ratio <= 0) continue;
    all.push(ratio);
    const key = p.category ?? '(none)';
    const list = per.get(key);
    if (list === undefined) per.set(key, [ratio]);
    else list.push(ratio);
  }
  const byCategory = new Map<string, RawStats>();
  for (const [key, list] of per) byCategory.set(key, rawStats(list));
  return { global: rawStats(all), byCategory };
}

/** The multiples one category is valued with: shrunk median and range, global fallback. */
export function categoryMultiples(category: string | null, comps: { global: RawStats; byCategory: Map<string, RawStats> }, model: ModelConstants = MODEL): CategoryStats {
  const raw = comps.byCategory.get(category ?? '(none)');
  const n = raw?.n ?? 0;
  const multiple = shrink(raw?.median ?? comps.global.median, comps.global.median, n, model);
  let multiple_low = shrink(raw?.q1 ?? comps.global.q1, comps.global.q1, n, model);
  let multiple_high = shrink(raw?.q3 ?? comps.global.q3, comps.global.q3, n, model);
  if (multiple_low > multiple) multiple_low = multiple;
  if (multiple_high < multiple) multiple_high = multiple;
  return {
    category: category ?? '(none)',
    peers: n,
    raw_median: raw === undefined ? null : round4(raw.median),
    multiple: round4(multiple),
    multiple_low: round4(multiple_low),
    multiple_high: round4(multiple_high),
  };
}

/** The growth and maturity adjustments for one protocol. */
function adjustments(protocol: SnapshotProtocol, asOf: string, model: ModelConstants): { growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  return { growthPct, growthMult, maturityMult, age };
}

/** The fitted model: the page's constants plus how they scored on the comps. */
export interface FitResult {
  page: PageModel;
  validation: ValidationStats;
}

/** The shape candidates the fit chooses among, in the order ties break. */
const FIT_GROWTH_WEIGHTS = [0, 0.25, 0.5, 0.75, 1, 1.5, 2];
const FIT_MATURITY_FLOORS = [0.4, 0.5, 0.6, 0.7, 0.8];
const FIT_MATURITY_RANGES = [0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1];

/** The protocols the fit learns from: a token that already trades, a market cap, a real TVL. */
function compProtocols(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter((p) => {
    if (p.mcap_usd === null || p.tvl_usd <= 0) return false;
    const ratio = p.mcap_usd / p.tvl_usd;
    return Number.isFinite(ratio) && ratio > 0;
  });
}

/** One shape's fit over a set of comps: the median-ratio base and the median absolute log error. */
function fitShape(comps: SnapshotProtocol[], asOf: string, model: ModelConstants): { growthWeight: number; maturityFloor: number; maturityRange: number; base: number; score: number } {
  let best = { growthWeight: model.growth_weight, maturityFloor: model.maturity_floor, maturityRange: model.maturity_range, base: 0, score: Number.POSITIVE_INFINITY };
  for (const gw of FIT_GROWTH_WEIGHTS) {
    for (const mf of FIT_MATURITY_FLOORS) {
      for (const mr of FIT_MATURITY_RANGES) {
        const m: ModelConstants = { ...model, growth_weight: gw, maturity_floor: mf, maturity_range: mr };
        const ratios: number[] = [];
        for (const p of comps) {
          const { growthMult, maturityMult } = adjustments(p, asOf, m);
          ratios.push(p.mcap_usd! / (p.tvl_usd * growthMult * maturityMult));
        }
        const base = quantile([...ratios].sort((a, b) => a - b), 0.5);
        const errs: number[] = [];
        for (const p of comps) {
          const { growthMult, maturityMult } = adjustments(p, asOf, m);
          errs.push(Math.abs(Math.log(p.mcap_usd! / (p.tvl_usd * base * growthMult * maturityMult))));
        }
        const score = quantile([...errs].sort((a, b) => a - b), 0.5);
        if (score < best.score) best = { growthWeight: gw, maturityFloor: mf, maturityRange: mr, base, score };
      }
    }
  }
  return best;
}

/**
 * Fit the page's model to the snapshot's own comps, then measure it honestly: leave-one-out over
 * every comp, and a walk-forward split that fits the older half by listing date and scores the
 * newer half. Deterministic: fixed candidate grids, fixed tie order, no clock and no randomness.
 */
export function fitModel(snapshot: Snapshot, model: ModelConstants = MODEL): FitResult {
  const comps = compProtocols(snapshot);
  if (comps.length < 16) {
    const ratios = comps.map((p) => p.mcap_usd! / p.tvl_usd).sort((a, b) => a - b);
    const base = comps.length > 0 ? round6(quantile(ratios, 0.5)) : 0.3;
    return {
      page: { base_multiple: base, growth_weight: model.growth_weight, growth_floor: model.growth_floor, growth_cap: model.growth_cap, maturity_floor: model.maturity_floor, maturity_range: model.maturity_range, maturity_days: model.maturity_days, unknown_age_days: model.unknown_age_days },
      validation: { comps: comps.length, loo_median_abs_log_err: 0, loo_within_2x: 0, baseline_loo_median_abs_log_err: 0, wf_train: 0, wf_test: 0, wf_median_abs_log_err: 0, wf_within_2x: 0, interval_low_factor: 0.5, interval_high_factor: 2 },
    };
  }
  const fit = fitShape(comps, snapshot.as_of, model);
  const base = round6(fit.base);
  const fitted: ModelConstants = { ...model, growth_weight: fit.growthWeight, maturity_floor: fit.maturityFloor, maturity_range: fit.maturityRange };
  const page: PageModel = { base_multiple: base, growth_weight: fit.growthWeight, growth_floor: model.growth_floor, growth_cap: model.growth_cap, maturity_floor: fit.maturityFloor, maturity_range: fit.maturityRange, maturity_days: model.maturity_days, unknown_age_days: model.unknown_age_days };
  const ratios: number[] = [];
  const resid: number[] = [];
  for (const p of comps) {
    const { growthMult, maturityMult } = adjustments(p, snapshot.as_of, fitted);
    ratios.push(p.mcap_usd! / (p.tvl_usd * growthMult * maturityMult));
    resid.push(p.mcap_usd! / (p.tvl_usd * base * growthMult * maturityMult));
  }
  const sortedResid = [...resid].sort((a, b) => a - b);
  const looErrs: number[] = [];
  for (let i = 0; i < comps.length; i++) {
    const others = ratios.filter((_, j) => j !== i).sort((a, b) => a - b);
    const baseI = quantile(others, 0.5);
    const p = comps[i]!;
    const { growthMult, maturityMult } = adjustments(p, snapshot.as_of, fitted);
    looErrs.push(Math.abs(Math.log(p.mcap_usd! / (p.tvl_usd * baseI * growthMult * maturityMult))));
  }
  const ordered = [...comps].sort((a, b) => {
    const la = a.listed_at ?? '9999';
    const lb = b.listed_at ?? '9999';
    if (la !== lb) return la < lb ? -1 : 1;
    return a.slug < b.slug ? -1 : 1;
  });
  const half = Math.floor(ordered.length / 2);
  const train = ordered.slice(0, half);
  const test = ordered.slice(half);
  const wfFit = fitShape(train, snapshot.as_of, model);
  const wfBase = round6(wfFit.base);
  const wfModel: ModelConstants = { ...model, growth_weight: wfFit.growthWeight, maturity_floor: wfFit.maturityFloor, maturity_range: wfFit.maturityRange };
  const wfErrs = test.map((p) => {
    const { growthMult, maturityMult } = adjustments(p, snapshot.as_of, wfModel);
    return Math.abs(Math.log(p.mcap_usd! / (p.tvl_usd * wfBase * growthMult * maturityMult)));
  });
  // The naive baseline the fit must beat: TVL x the flat median ratio, no growth or maturity term,
  // measured with the same leave-one-out discipline.
  const naiveRatios = comps.map((p) => p.mcap_usd! / p.tvl_usd);
  const naiveErrs: number[] = [];
  for (let i = 0; i < comps.length; i++) {
    const others = naiveRatios.filter((_, j) => j !== i).sort((a, b) => a - b);
    const baseI = quantile(others, 0.5);
    naiveErrs.push(Math.abs(Math.log(comps[i]!.mcap_usd! / (comps[i]!.tvl_usd * baseI))));
  }
  const validation: ValidationStats = {
    comps: comps.length,
    loo_median_abs_log_err: round4(quantile([...looErrs].sort((a, b) => a - b), 0.5)),
    loo_within_2x: round4(looErrs.filter((e) => e <= Math.log(2)).length / looErrs.length),
    baseline_loo_median_abs_log_err: round4(quantile([...naiveErrs].sort((a, b) => a - b), 0.5)),
    wf_train: train.length,
    wf_test: test.length,
    wf_median_abs_log_err: round4(quantile([...wfErrs].sort((a, b) => a - b), 0.5)),
    wf_within_2x: round4(wfErrs.filter((e) => e <= Math.log(2)).length / wfErrs.length),
    interval_low_factor: round4(quantile(sortedResid, 0.25)),
    interval_high_factor: round4(quantile(sortedResid, 0.75)),
  };
  return { page, validation };
}

/**
 * The headline implied value under the fitted page model, computed in the dashboard's own order
 * (TVL x base x growth x maturity) so the page recomputes the same number board.json carries.
 */
export function impliedFitted(protocol: SnapshotProtocol, asOf: string, page: PageModel, model: ModelConstants = MODEL): { implied: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const fitted: ModelConstants = { ...model, growth_weight: page.growth_weight, maturity_floor: page.maturity_floor, maturity_range: page.maturity_range };
  const { growthPct, growthMult, maturityMult, age } = adjustments(protocol, asOf, fitted);
  const implied = Math.max(1, Math.round(protocol.tvl_usd * page.base_multiple * growthMult * maturityMult));
  return { implied, growthPct, growthMult, maturityMult, age };
}

/** Age bands (days) and TVL bands (USD) for the launch-odds cross-section. */
function ageBand(age: number | null): number {
  if (age === null) return 4;
  if (age < 180) return 0;
  if (age < 365) return 1;
  if (age < 730) return 2;
  return 3;
}

function tvlBand(tvl: number): number {
  if (tvl < 10_000_000) return 0;
  if (tvl < 50_000_000) return 1;
  if (tvl < 200_000_000) return 2;
  return 3;
}

/**
 * The launch-odds table over the whole snapshot: for each age x TVL band, the Laplace-smoothed
 * share of protocols that already have a token. A cross-sectional propensity, not a forecast.
 */
export function launchOddsTable(snapshot: Snapshot): Map<string, number> {
  const cells = new Map<string, { tok: number; total: number }>();
  for (const p of snapshot.protocols) {
    const key = `${ageBand(ageDays(snapshot.as_of, p.listed_at))}:${tvlBand(p.tvl_usd)}`;
    const cell = cells.get(key) ?? { tok: 0, total: 0 };
    cell.total += 1;
    if (p.mcap_usd !== null) cell.tok += 1;
    cells.set(key, cell);
  }
  const table = new Map<string, number>();
  for (const [key, cell] of cells) table.set(key, Math.round(((cell.tok + 1) / (cell.total + 2)) * 100) / 100);
  return table;
}

/** One protocol's launch odds from the table. */
export function launchOdds(p: SnapshotProtocol, asOf: string, table: Map<string, number>): number {
  return table.get(`${ageBand(ageDays(asOf, p.listed_at))}:${tvlBand(p.tvl_usd)}`) ?? 0;
}

/** The headline implied value and its range for one protocol under its category's multiples. */
export function impliedValue(protocol: SnapshotProtocol, asOf: string, stats: CategoryStats, model: ModelConstants): { implied: number; low: number; high: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const { growthPct, growthMult, maturityMult, age } = adjustments(protocol, asOf, model);
  const factor = growthMult * maturityMult;
  const implied = Math.max(1, Math.round(protocol.tvl_usd * stats.multiple * factor));
  const low = Math.max(1, Math.min(implied, Math.round(protocol.tvl_usd * stats.multiple_low * factor)));
  const high = Math.max(implied, Math.round(protocol.tvl_usd * stats.multiple_high * factor));
  return { implied, low, high, growthPct, growthMult, maturityMult, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Categories the brief's own watchlist definition treats as products of a token that already
 * trades (or as an exchange), never as a protocol waiting on a launch of its own. */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Whole words that mark a wrapped or staked product in a name, in any case. */
const PRODUCT_WORDS = /\b(wrapped|staked|staking)\b/i;

/** Exchange names a product of an exchange begins with, per the brief's watchlist definition. */
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/**
 * Whether a protocol is one the board may rank. The board applies the brief's own definition of
 * a pre-token protocol at EVERY size, not only above the watchlist floor: no token recorded, not
 * a versioned pool, and not a wrapped, staked or bridged product of one that trades — WBTC is
 * Bitcoin on Ethereum wherever it sits, and a bridge is a product, not a launch candidate.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  return (
    isPreToken(p) &&
    !VERSIONED.test(p.name) &&
    !(p.category !== null && PRODUCT_CATEGORIES.has(p.category)) &&
    !PRODUCT_WORDS.test(p.name) &&
    !EXCHANGE_PREFIX.test(p.name)
  );
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The headline sentence's figures: how many watchlist slugs, how many rows, how many live protocols. */
export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

/** The protocols the board ranks, strongest first, with ranks 1..n, and the fit that scored them. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): { rows: BoardRow[]; fit: FitResult } {
  const index = bySlug(snapshot.protocols);
  const fit = fitModel(snapshot, model);
  const odds = launchOddsTable(snapshot);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but the
  // board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The full radar: every other rankable pre-token protocol, at any TVL. No cap: coverage is the point.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }

  const scored = [...chosen.values()].map((p) => {
    const { implied, growthPct, growthMult, maturityMult, age } = impliedFitted(p, snapshot.as_of, fit.page, model);
    return { p, implied, growthPct, growthMult, maturityMult, age };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  const rows = scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token' as const,
    age_days: s.age,
    implied_value_usd: s.implied,
    launch_odds: launchOdds(s.p, snapshot.as_of, odds),
    model: {
      base_multiple: fit.page.base_multiple,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
  return { rows, fit };
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** A one-line verdict on farming this row, from its capital tier and hold window. */
export function farmVerdict(p: SnapshotProtocol, age: number | null): string {
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  if (capital <= 50 && hold <= 30) return 'Light farm: small capital, short hold.';
  if (capital <= 100) return 'Moderate farm: mid capital, weekly activity.';
  if (hold >= 60) return 'Patient farm: long qualifying window, start early.';
  return 'Heavy farm: large capital position, best split across wallets you control.';
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age), never from a hand-written list of
 * names. A multichain protocol gets a second-chain step naming its other chain.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const steps: FarmStep[] = [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm ${p.name} with, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week in ${p.name}, such as a deposit, a borrow, a swap or a vote, so the wallet reads as a real user and not a one-day visitor.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
  ];
  if (p.chains.length > 1) {
    steps.push({
      text: `Repeat a smaller position on ${p.chains[1]}, the protocol's second chain, so the wallet is active in more than one of ${p.name}'s markets.`,
      cost: `about $${Math.max(25, Math.round(capital / 2))} of capital and about $3 of gas`,
      time: '15 minutes',
    });
  }
  steps.push(
    {
      text: `Open ${p.name}'s own points or rewards page and follow only the tasks it publishes there; never follow a claim link from a message or a search ad.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  );
  return steps;
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's dashboard form: the range, the evidence and the farm plan join it here. */
export function radarRow(row: BoardRow, snapshot: Snapshot, comps: { global: RawStats; byCategory: Map<string, RawStats> }, model: ModelConstants, fit: FitResult): RadarRow {
  const stats = categoryMultiples(row.category, comps, model);
  const p: SnapshotProtocol = {
    slug: row.slug, name: row.name, category: row.category, chains: row.chains, tvl_usd: row.tvl_usd,
    change_7d: row.change_7d, mcap_usd: row.mcap_usd, listed_at: row.listed_at, gecko_id: row.gecko_id, symbol: row.symbol,
  };
  const { growthMult, maturityMult } = impliedFitted(p, snapshot.as_of, fit.page, model);
  const low = Math.max(1, Math.min(row.implied_value_usd, Math.round(row.implied_value_usd * fit.validation.interval_low_factor)));
  const high = Math.max(row.implied_value_usd, Math.round(row.implied_value_usd * fit.validation.interval_high_factor));
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    implied_low_usd: low,
    implied_high_usd: high,
    launch_odds: row.launch_odds,
    multiple: round4(fit.page.base_multiple * growthMult * maturityMult),
    peer_count: stats.peers,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    watchlist: snapshot.watchlist.includes(row.slug),
    farm_verdict: farmVerdict(p, row.age_days),
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const { rows: board, fit } = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const comps = compStats(snapshot, model);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const categories = [...comps.byCategory.keys()]
    .map((key) => categoryMultiples(key === '(none)' ? null : key, comps, model))
    .sort((a, b) => b.peers - a.peers || (a.category < b.category ? -1 : 1));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model: fit.page,
    validation: fit.validation,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    protocol_total: snapshot.protocols.length,
    pretoken_total: snapshot.protocols.filter(isPreToken).length,
    global_peers: comps.global.n,
    global_median: round4(comps.global.median),
    categories,
    rows: board.map((row) => radarRow(row, snapshot, comps, model, fit)),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
