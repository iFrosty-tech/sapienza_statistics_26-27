/**
 * Build-time figure provider of homework 9, the Poisson process and the
 * regression parabola (called by src/build/site-plugin.js).
 *
 * Every simulation is seeded; Galton's and Anscombe's data are those of homework 8.
 *
 * Figure ids (<!-- @figure id=… --> markers of homework/11/index.html)
 *   paths         Fig. 1, a few paths of N(t)
 *   counts        Table 1, N(1) against the Poisson law
 *   gaps          Fig. 2, the interarrival times against the exponential law
 *   survival      Fig. 3, the empirical log-survival function of the interarrival times
 *   arrivals      Fig. 4, the arrival times T_k against their Erlang laws
 *   times         Table 2, moments and Kolmogorov–Smirnov tests of every simulated time
 *   grid          Table 3, the Bernoulli grid against the Poisson process
 *   galtonFit     Table 4, the line and the parabola on Galton's heights
 *   galton        Fig. 5, Galton's heights with the line and the parabola
 *   r2            Table 5, r² against the R² of the parabola on every data set
 *   fits          Fig. 6, line and parabola on Anscombe's quartet and on Y = X²
 *   nullLaw       Table 6, the excess of the parabola under a linear truth
 *   parameters    Table A1, the parameters of the computation
 *
 * Tokens ({{fig.<key>}}); every value is a display string.
 */

import { GALTON } from '../../src/data/galton.js';
import { ANSCOMBE } from '../../src/data/anscombe.js';
import { expandCounts } from '../../src/lib/regression.js';
import { createRandom } from '../../src/lib/random.js';
import { boxMuller } from '../../src/lib/normal.js';
import { poissonPmf, pooledChiSquare } from '../../src/lib/stats.js';
import {
  arrivalTimes,
  countsAt,
  erlangLaw,
  exponentialLaw,
  gridGapDistance,
  interarrivalTimes,
  kolmogorovSmirnov,
  sampleMoments,
  simulateByCounts,
  simulateOnGrid,
  tally,
} from '../../src/lib/poisson.js';
import { compareLinearQuadratic, correlation, polynomialFit, quadraticNullStudy } from '../../src/lib/polynomial-regression.js';
import {
  renderArrivalPanels,
  renderCountTable,
  renderFitPanels,
  renderGaltonFits,
  renderGaltonFitTable,
  renderGapHistogram,
  renderGridTable,
  renderLogSurvival,
  renderQuadraticNullTable,
  renderR2Table,
  renderSamplePaths,
  renderTimesTable,
} from '../../src/lib/hw11-charts.js';
import { fmt, int, renderParametersTable, sci } from '../../src/lib/penetration-charts.js';

/** Every number the page quotes follows from these parameters. */
export const PARAMS = Object.freeze({
  seed: 20261208, // the master seed; each study adds a fixed offset
  rate: 2, // λ, arrivals per unit of time
  horizon: 20, // T of the counts construction: N(T) has mean λT = 40
  paths: 10000, // simulated paths of the process
  gapsPerPath: 10, // interarrival times W_1, …, W_10 taken from every path
  ks: [1, 2, 5, 10], // the arrival times T_k compared with their laws
  countTime: 1, // N(t) is checked against the Poisson law at this t
  shownPaths: 5, // paths drawn in Fig. 1
  shownHorizon: 5, // time span of Fig. 1
  gridSteps: [0.5, 0.2, 0.05, 0.01, 0.001], // values of λh in Table 3
  jitter: 0.45, // display jitter of Galton's points in Fig. 5 (in), as in homework 8
  curvedSize: 300, // simulated pairs of the two Y = X² samples
  normalSize: 100, // simulated pairs of the bivariate normal sample of Table 5
  normalRho: 0.5,
  nullNs: [10, 20, 50, 200], // sample sizes of Table 6
  nullReplicates: 5000, // replicates per sample size
  buildWidth: 640,
  panelWidth: 300,
});

/** A p-value as plain text for the tokens, which are escaped: a decimal down to 0.0001, scientific notation below. */
const pText = (p) => (p >= 1e-4 ? fmt(p, 4) : sci(p, 2));

const ordinal = (k) => (k === 1 ? 'first' : k === 2 ? 'second' : `${k}th`);

/**
 * @returns {Promise<{ html: Record<string, string>, tokens: Record<string, string> }>}
 */
export default async function provide() {
  const P = PARAMS;
  const { seed, rate, buildWidth } = P;

  /* ================================================================ exercise 1 */

  const paths = simulateByCounts({ rate, horizon: P.horizon, paths: P.paths, seed });
  const shown = simulateByCounts({ rate, horizon: P.shownHorizon, paths: P.shownPaths, seed: seed + 1 });

  /* ---- N(1) against Poisson(λ) */
  const n1 = countsAt(paths, P.countTime);
  const mean1 = rate * P.countTime;
  const observedCounts = tally(n1);
  const expectedCounts = observedCounts.map((_, k) => P.paths * poissonPmf(k, mean1));
  // The last category takes the whole upper tail, so that the expected counts sum to the number of paths.
  expectedCounts[expectedCounts.length - 1] = P.paths - expectedCounts.slice(0, -1).reduce((s, v) => s + v, 0);
  const chi = pooledChiSquare(observedCounts, expectedCounts, { minExpected: 5 });
  const countRows = chi.bins.map((b, i) => ({
    label: i === chi.bins.length - 1 ? `≥ ${b.from}` : b.from === b.to ? String(b.from) : `${b.from}–${b.to}`,
    observed: b.observed,
    expected: b.expected,
  }));
  const n1Moments = sampleMoments(n1);

  /* ---- interarrival and arrival times */
  const expLaw = exponentialLaw(rate);
  const gaps = interarrivalTimes(paths, P.gapsPerPath);
  const gapMoments = sampleMoments(gaps);
  const gapKs = kolmogorovSmirnov(gaps, expLaw.cdf);
  const arrivals = P.ks.map((k) => {
    const values = arrivalTimes(paths, k);
    const law = erlangLaw(k, rate);
    return { k, values, law, moments: sampleMoments(values), ks: kolmogorovSmirnov(values, law.cdf) };
  });
  const w1 = interarrivalTimes(paths, 2).filter((_, i) => i % 2 === 0);
  const w2 = interarrivalTimes(paths, 2).filter((_, i) => i % 2 === 1);
  const lagCorrelation = correlation(w1, w2);

  const timeRows = [
    { name: `${'W'}, pooled`, lawName: `Exponential(${rate})`, law: expLaw, moments: gapMoments, ks: gapKs },
    ...arrivals.map((a) => ({ name: `T<sub>${a.k}</sub>`, lawName: a.k === 1 ? `Exponential(${rate})` : `Erlang(${a.k}, ${rate})`, law: a.law, moments: a.moments, ks: a.ks })),
  ];

  /* ---- the Bernoulli grid */
  const gridRows = P.gridSteps.map((p, i) => {
    const h = p / rate;
    const gp = simulateOnGrid({ rate, h, arrivals: P.gapsPerPath, paths: P.paths, seed: seed + 10 + i });
    const w = interarrivalTimes(gp, P.gapsPerPath);
    return { p, h, moments: sampleMoments(w), exact: gridGapDistance(rate, h), ks: kolmogorovSmirnov(w, expLaw.cdf) };
  });

  /* ================================================================ exercise 2 */

  const galton = expandCounts(GALTON.parent, GALTON.child, GALTON.counts);
  const G = compareLinearQuadratic(galton.xs, galton.ys);
  const Greverse = compareLinearQuadratic(galton.ys, galton.xs);
  const jitterRng = createRandom(seed + 20);
  const shake = () => (2 * jitterRng.uniform() - 1) * P.jitter;
  const galtonPoints = galton.xs.map((x, i) => ({ x: x + shake(), y: galton.ys[i] + shake() }));

  const anscombe = ANSCOMBE.map((s) => ({ ...s, cmp: compareLinearQuadratic(s.x, s.y) }));

  const uniform = createRandom(seed + 21).uniform;
  const symX = Array.from({ length: P.curvedSize }, () => 2 * uniform() - 1);
  const posX = Array.from({ length: P.curvedSize }, () => uniform());
  const square = (xs) => xs.map((x) => x * x);
  const symmetric = { x: symX, y: square(symX) };
  const positive = { x: posX, y: square(posX) };
  symmetric.cmp = compareLinearQuadratic(symmetric.x, symmetric.y);
  positive.cmp = compareLinearQuadratic(positive.x, positive.y);

  const z = boxMuller(createRandom(seed + 22).uniform, 2 * P.normalSize);
  const nc = Math.sqrt(1 - P.normalRho ** 2);
  const normal = { x: [], y: [] };
  for (let i = 0; i < P.normalSize; i += 1) {
    normal.x.push(z[2 * i]);
    normal.y.push(P.normalRho * z[2 * i] + nc * z[2 * i + 1]);
  }
  normal.cmp = compareLinearQuadratic(normal.x, normal.y);

  const r2Rows = [
    { name: 'Galton, child on parent', cmp: G },
    { name: 'Galton, parent on child', cmp: Greverse },
    ...anscombe.map((s) => ({ name: `Anscombe ${s.key}`, cmp: s.cmp })),
    { name: `Normal, ρ = ${P.normalRho}`, cmp: normal.cmp },
    { name: 'Y = X², X on (−1, 1)', cmp: symmetric.cmp },
    { name: 'Y = X², X on (0, 1)', cmp: positive.cmp },
  ];

  const nullRows = quadraticNullStudy({ ns: P.nullNs, rho: P.normalRho, replicates: P.nullReplicates, seed: seed + 30 });

  const ansDomain = { xDomain: [3, 20], yDomain: [2, 14] };
  const fitSets = [
    ...anscombe.map((s) => ({ ...s, ...ansDomain, title: `Anscombe ${s.key}` })),
    { ...symmetric, key: 'sym', title: 'Y = X², X on (−1, 1)', xDomain: [-1.1, 1.1], yDomain: [-0.15, 1.15] },
    { ...positive, key: 'pos', title: 'Y = X², X on (0, 1)', xDomain: [-0.05, 1.05], yDomain: [-0.15, 1.15] },
  ];

  /* ================================================================ output */

  const html = {
    paths: renderSamplePaths({ paths: shown, rate, horizon: P.shownHorizon, id: 'fig-paths', width: buildWidth }),
    counts: renderCountTable({ rows: countRows, paths: P.paths, mean: mean1 }),
    gaps: renderGapHistogram({ gaps, law: expLaw, rate, edges: Array.from({ length: 31 }, (_, i) => +(i * 0.1).toFixed(10)), id: 'fig-gaps', width: buildWidth }),
    survival: renderLogSurvival({ gaps, rate, grid: Array.from({ length: 41 }, (_, i) => +(i * 0.125).toFixed(10)), id: 'fig-survival', width: buildWidth }),
    arrivals: renderArrivalPanels({ rows: arrivals, rate, id: 'fig-arrivals', width: P.panelWidth }),
    times: renderTimesTable(timeRows),
    grid: renderGridTable(gridRows, rate),
    galtonFit: renderGaltonFitTable(G),
    galton: renderGaltonFits({ points: galtonPoints, cmp: G, id: 'fig-galton', width: buildWidth }),
    r2: renderR2Table(r2Rows),
    fits: renderFitPanels({ sets: fitSets, id: 'fig-fits', width: P.panelWidth }),
    nullLaw: renderQuadraticNullTable(nullRows, P.nullReplicates),
    parameters: renderParametersTable([
      ['Master seed', String(seed), 'Each study adds a fixed offset'],
      ['Rate λ', String(rate), 'Arrivals per unit of time; every simulation of exercise 1'],
      ['Simulated paths', int(P.paths), `Counts construction on [0, ${P.horizon}], N(${P.horizon}) ~ Poisson(${rate * P.horizon}); Tables 1 and 2, Figures 2 to 4`],
      ['Interarrival times per path', String(P.gapsPerPath), `W₁ to W${String(P.gapsPerPath).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d])}, ${int(P.paths * P.gapsPerPath)} in all; Table 2, Figures 2 and 3`],
      ['Bernoulli grid', `λh = ${P.gridSteps.join(', ')}`, `${int(P.paths)} paths of ${P.gapsPerPath} arrivals for each slot width; Table 3`],
      ['Galton pairs', int(G.n), 'Galton (1886), Table I, as in homework 8; Tables 4 and 5, Figure 5'],
      ['Jitter', `±${P.jitter} in`, 'Display only, Figure 5'],
      ['Samples of Y = X²', `${P.curvedSize} pairs each`, 'X uniform on (−1, 1) and on (0, 1); Table 5, Figure 6'],
      ['Normal sample', `${P.normalSize} pairs`, `Bivariate normal, ρ = ${P.normalRho}; Table 5`],
      ['Null law of the excess', `${int(P.nullReplicates)} replicates`, `Bivariate normal, ρ = ${P.normalRho}, n = ${P.nullNs.join(', ')}; Table 6`],
    ]),
  };

  const tokens = {};
  const token = (key, value) => {
    tokens[key] = String(value);
  };

  token('params.rate', rate);
  token('params.horizon', P.horizon);
  token('params.mean', rate * P.horizon);
  token('params.paths', int(P.paths));
  token('params.gapsPerPath', P.gapsPerPath);
  token('params.gaps', int(gaps.length));
  token('params.jitter', P.jitter);
  token('params.nullReplicates', int(P.nullReplicates));

  token('n1.mean', fmt(n1Moments.mean, 4));
  token('n1.variance', fmt(n1Moments.variance, 4));
  token('n1.chi', fmt(chi.statistic, 2));
  token('n1.df', chi.df);
  token('n1.p', pText(chi.p));
  token('n1.lambda', mean1);

  token('gaps.mean', fmt(gapMoments.mean, 4));
  token('gaps.variance', fmt(gapMoments.variance, 4));
  token('gaps.d', fmt(gapKs.d, 4));
  token('gaps.p', pText(gapKs.p));
  token('gaps.lag', fmt(lagCorrelation, 4));
  token('gaps.lagBand', fmt(1.96 / Math.sqrt(P.paths - 1), 4));
  token('gaps.theoryMean', fmt(1 / rate, 4));
  token('gaps.theoryVariance', fmt(1 / rate ** 2, 4));
  const pmin = Math.min(...arrivals.map((a) => a.ks.p));
  const pmax = Math.max(...arrivals.map((a) => a.ks.p));
  token('arrivals.pmin', pText(pmin));
  token('arrivals.pmax', pText(pmax));
  const t10 = arrivals.find((a) => a.k === 10);
  token('t10.mean', fmt(t10.moments.mean, 3));
  token('t10.variance', fmt(t10.moments.variance, 3));
  token('t10.theoryMean', fmt(t10.law.mean, 3));
  token('t10.theoryVariance', fmt(t10.law.variance, 3));
  token('t10.ordinal', ordinal(10));

  const coarse = gridRows[0];
  const fine = gridRows.at(-1);
  token('grid.coarseP', fmt(coarse.p, 1));
  token('grid.coarseExact', fmt(coarse.exact, 4));
  token('grid.coarseVariance', fmt(coarse.moments.variance, 4));
  token('grid.fineP', fmt(fine.p, 3));
  token('grid.fineExact', fmt(fine.exact, 4));
  token('grid.fineD', fmt(fine.ks.d, 4));
  token('grid.fineKsP', pText(fine.ks.p));
  const ksNoise = 1.358 / Math.sqrt(P.paths * P.gapsPerPath);
  token('grid.noise', fmt(ksNoise, 4));

  token('galton.n', int(G.n));
  token('galton.r', fmt(G.r, 4));
  token('galton.r2', fmt(G.r2, 4));
  token('galton.r2q', fmt(G.quadratic.r2, 4));
  token('galton.r2qPrecise', fmt(G.quadratic.r2, 5));
  token('galton.r2Precise', fmt(G.r2, 5));
  token('galton.adjLinear', fmt(G.linear.adjR2, 5));
  token('galton.adjQuadratic', fmt(G.quadratic.adjR2, 5));
  token('galton.increment', fmt(G.increment, 4));
  token('galton.incrementPct', fmt(100 * G.increment, 2));
  token('galton.partial', fmt(G.partial, 4));
  token('galton.f', fmt(G.f, 2));
  token('galton.p', pText(G.p));
  token('galton.c', fmt(G.quadratic.coef[2], 4));
  token('galton.gamma', fmt(G.quadratic.centred[2], 4));
  token('galton.sseLinear', fmt(G.linear.sse, 1));
  token('galton.sseQuadratic', fmt(G.quadratic.sse, 1));
  token('galton.reverseR2q', fmt(Greverse.quadratic.r2, 4));
  token('galton.df', int(G.n - 3));
  // How far the two curves drift apart inside the range of the data.
  const gaps2 = [];
  for (let x = 64; x <= 73; x += 0.25) {
    const lin = G.linear.coef[0] + G.linear.coef[1] * x;
    const quad = G.quadratic.coef[0] + G.quadratic.coef[1] * x + G.quadratic.coef[2] * x * x;
    gaps2.push(Math.abs(quad - lin));
  }
  token('galton.maxGap', fmt(Math.max(...gaps2), 2));
  // Ill-conditioning of the raw design: the correlation of x and x² on Galton's parents.
  token('galton.rxx2', fmt(correlation(galton.xs, galton.xs.map((x) => x * x)), 6));

  const [ansI, ansII, ansIII, ansIV] = anscombe;
  token('ans.I.r2', fmt(ansI.cmp.r2, 3));
  token('ans.I.r2q', fmt(ansI.cmp.quadratic.r2, 3));
  token('ans.I.p', pText(ansI.cmp.p));
  token('ans.I.adjLinear', fmt(ansI.cmp.linear.adjR2, 3));
  token('ans.I.adjQuadratic', fmt(ansI.cmp.quadratic.adjR2, 3));
  token('ans.II.r2q', fmt(ansII.cmp.quadratic.r2, 6));
  token('ans.II.c', fmt(ansII.cmp.quadratic.coef[2], 4));
  token('ans.III.r2q', fmt(ansIII.cmp.quadratic.r2, 3));
  token('ans.IV.r2', fmt(ansIV.cmp.r2, 3));
  token('ans.r2', fmt(ansI.cmp.r2, 3));

  token('sym.r', fmt(symmetric.cmp.r, 3));
  token('sym.r2', fmt(symmetric.cmp.r2, 4));
  token('sym.rx2', fmt(symmetric.cmp.rX2 ** 2, 4));
  token('pos.r', fmt(positive.cmp.r, 3));
  token('pos.r2', fmt(positive.cmp.r2, 4));
  token('normal.r2', fmt(normal.cmp.r2, 4));
  token('normal.r2q', fmt(normal.cmp.quadratic.r2, 4));
  token('normal.p', pText(normal.cmp.p));

  const nullAt = (n) => nullRows.find((r) => r.n === n);
  token('null.share10', fmt(nullAt(10).meanShare, 4));
  token('null.theory10', fmt(nullAt(10).theory, 4));
  token('null.share200', fmt(nullAt(200).meanShare, 5));
  token('null.theory200', fmt(nullAt(200).theory, 5));
  token('null.rejectMin', `${fmt(100 * Math.min(...nullRows.map((r) => r.rejected)), 1)}%`);
  token('null.rejectMax', `${fmt(100 * Math.max(...nullRows.map((r) => r.rejected)), 1)}%`);

  // The identity R²_q = r²(y, ŷ_q) on every identifiable data set of Table 5.
  const maxIdentity = Math.max(...r2Rows.filter((r) => r.cmp.identifiable).map((r) => Math.abs(r.cmp.quadratic.r2 - r.cmp.rFitted ** 2)));
  token('identity.max', sci(maxIdentity, 1));
  token('r2.count', r2Rows.length);

  // A check that the parabola never loses to the line (rounding aside).
  if (r2Rows.some((r) => r.cmp.identifiable && r.cmp.quadratic.r2 < r.cmp.r2 - 1e-12)) throw new Error('[hw11] a parabola has a smaller R² than the line');
  // Sanity of the degree-one fit against r² on Galton's data.
  if (Math.abs(polynomialFit(galton.xs, galton.ys, 1).r2 - G.r2) > 1e-12) throw new Error('[hw11] R² of the line differs from r²');

  return { html, tokens };
}
