/**
 * Build-time figure provider of homework 10: geometric Brownian motion and the Ornstein–Uhlenbeck process
 * from the random walk of homework 3, the Poisson limit of the multinomial law, and Markov's and Chebyshev's
 * inequalities (called by src/build/site-plugin.js).
 *
 * Every simulation is seeded from PARAMS.seed with a fixed offset.
 *
 * Figure ids (<!-- @figure id=… --> markers of homework/12/index.html)
 *   listing      Listing 1, the Euler update and the coefficients of the three models
 *   drive        Fig. 1, one walk and the GBM and OU paths it drives
 *   moments      Table 1, the values at T against the exact laws
 *   euler        Table 2, the exact moments of the Euler scheme for several steps
 *   fans         Fig. 2, paths, means and quantile bands of the two processes
 *   spread       Fig. 3, the standard deviation across paths over time
 *   pull         Fig. 4, OU paths from several starting levels
 *   features     Table 3, features of the trajectories
 *   reversion    Table 4, the least-squares reversion rate on paths of growing length
 *   totals       Fig. 5, the binomial total against the Poisson law
 *   factors      Table 5, the three factors of the proof
 *   distance     Table 6, the total variation distance as n grows
 *   distanceFig  Fig. 6, the same on logarithmic axes
 *   trials       Table 7, simulated trials against independent Poisson counts
 *   markov       Fig. 7, upper tails against E[X]/a
 *   markovTable  Table 8, the same at a = 2μ, 4μ, 10μ
 *   chebyshev    Fig. 8, two-sided tails against 1/k²
 *   chebTable    Table 9, the same at k = 1.5, 2, 3
 *   empirical    Table 10, the inequalities on the simulated values of exercise 1
 *   parameters   Table A1, the parameters of the computation
 *
 * Tokens ({{fig.<key>}}); every value is a plain display string.
 */

import {
  eulerMoments,
  eulerOuStationaryVariance,
  eulerPath,
  gbmBarrierProbability,
  gbmLaw,
  incrementSource,
  ouHalfLife,
  ouLaw,
  quantile,
  reversionRate,
  simulateEnsemble,
  timeAverageMean,
  timeAverageVariance,
} from '../../src/lib/diffusions.js';
import {
  binomialTotalVariation,
  couplingBound,
  countVectors,
  limitConstant,
  multinomialMoments,
  multinomialPmf,
  pmfFactors,
  poissonProductPmf,
  simulateCounts,
  totalVariation,
} from '../../src/lib/multinomial.js';
import { LAWS, chebyshevExtremal, chebyshevSampleSize, empiricalTails, normalSampleSize } from '../../src/lib/inequalities.js';
import { kolmogorovSmirnov, sampleMoments } from '../../src/lib/poisson.js';
import { createRandom } from '../../src/lib/random.js';
import { binomialPmf, pearson, pooledChiSquare, Z_95 } from '../../src/lib/stats.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  renderChebyshevPanels,
  renderChebyshevTable,
  renderDistanceChart,
  renderDistanceTable,
  renderDrivePanels,
  renderEmpiricalTable,
  renderEulerTable,
  renderFactorsTable,
  renderFanPanels,
  renderFeaturesTable,
  renderMarkovPanels,
  renderMarkovTable,
  renderModelListing,
  renderMomentsTable,
  renderPull,
  renderReversionTable,
  renderSimulationTable,
  renderSpread,
  renderTotalPanels,
} from '../../src/lib/hw12-charts.js';
import { fmt, int, renderParametersTable, sci } from '../../src/lib/penetration-charts.js';
import { tex } from '../../src/lib/welford-charts.js';

/** Every number the page quotes follows from these parameters. */
export const PARAMS = Object.freeze({
  seed: 20261216, // the master seed; each study adds a fixed offset
  gbm: Object.freeze({ y0: 100, mu: 0.08, sigma: 0.3 }), // S(0), drift and volatility
  ou: Object.freeze({ y0: 100, theta: 2, m: 100, sigma: 30 }), // X(0), rate, long-run mean and volatility (σ = σ_GBM·S(0))
  sigmaHigh: 0.5, // the second volatility of the GBM regime argument (μ < σ²/2)
  horizon: 5, // T, units of time
  stepsPerUnit: 250, // Δ = 1/250
  paths: 10000, // paths of each ensemble
  recordEvery: 0.2, // record times 0, 0.2, …, T (multiples of Δ)
  shown: 5, // paths drawn in Fig. 2
  barrier: 50, // the level of the barrier feature of Table 3
  starts: [40, 70, 130, 160], // starting levels of Fig. 4
  pullHorizon: 3,
  eulerSteps: [1, 4, 12, 52, 250, 1000], // steps per unit of Table 2
  reversionHorizons: [5, 20, 100], // lengths of Table 4
  reversionPaths: 1000,
  reversionSteps: 50,
  lambdas: [1, 2.5], // λ₁, λ₂ of exercise 2
  distanceNs: [5, 10, 20, 50, 100, 200, 500, 1000, 10000, 100000, 1000000],
  totalNs: [5, 10, 50],
  factorCell: [1, 3],
  factorNs: [10, 100, 1000, 10000, 1000000],
  trialNs: [10, 100, 1000],
  trialReplicates: 20000,
  cutoff: 30, // coordinates enumerated up to 30 (Poisson tail mass below 10⁻¹⁵)
  draws: 100000, // simulated values per law in Fig. 8
  ks: [1.5, 2, 3],
  ratios: [2, 4, 10],
  buildWidth: 640,
  panelWidth: 300,
  narrowWidth: 210,
});

const pText = (p) => (p >= 1e-4 ? fmt(p, 4) : sci(p, 2));
const pct = (v, d = 1) => `${fmt(100 * v, d)}%`;

/**
 * @returns {Promise<{ html: Record<string, string>, tokens: Record<string, string> }>}
 */
export default async function provide() {
  const P = PARAMS;
  const { seed, gbm, ou, horizon: T, buildWidth } = P;
  const recordTimes = Array.from({ length: Math.round(T / P.recordEvery) + 1 }, (_, i) => +(i * P.recordEvery).toFixed(10));
  const last = recordTimes.length - 1;

  /* ================================================================ exercise 1 */

  const common = { paths: P.paths, horizon: T, stepsPerUnit: P.stepsPerUnit, gbm, ou, recordTimes };
  const walk = simulateEnsemble({ ...common, seed, noise: 'rademacher', keep: P.shown });
  const gauss = simulateEnsemble({ ...common, seed: seed + 1, noise: 'gaussian' });
  const dt = walk.dt;
  const gLawT = gbmLaw(gbm, T);
  const oLawT = ouLaw(ou, T);
  const ouStationarySd = Math.sqrt(ouLaw(ou, Infinity).variance);

  /* ---- Table 1 */
  const momentRow = (process, noise, scheme, values, law) => {
    const m = sampleMoments(values);
    return { process, noise, scheme, mean: m.mean, sd: Math.sqrt(m.variance), exactMean: law.mean, exactSd: Math.sqrt(law.variance), ks: kolmogorovSmirnov(values, law.cdf) };
  };
  const momentRows = [
    momentRow('GBM', 'Rademacher', 'Euler', walk.gbmEuler.at[last], gLawT),
    momentRow('GBM', 'Rademacher', 'Exact formula', walk.gbmExact.at[last], gLawT),
    momentRow('GBM', 'Gaussian', 'Euler', gauss.gbmEuler.at[last], gLawT),
    momentRow('GBM', 'Gaussian', 'Exact formula', gauss.gbmExact.at[last], gLawT),
    momentRow('OU', 'Rademacher', 'Euler', walk.ouEuler.at[last], oLawT),
    momentRow('OU', 'Rademacher', 'Exact recursion', walk.ouExact.at[last], oLawT),
    momentRow('OU', 'Gaussian', 'Euler', gauss.ouEuler.at[last], oLawT),
    momentRow('OU', 'Gaussian', 'Exact recursion', gauss.ouExact.at[last], oLawT),
  ];

  /* ---- Table 2 */
  const eulerRows = P.eulerSteps.map((steps) => {
    const step = 1 / steps;
    return {
      label: steps === 1 ? '1' : `1/${steps}`,
      gbm: eulerMoments('gbm', gbm, step, T * steps),
      gbmExactMean: gLawT.mean,
      gbmExactSd: Math.sqrt(gLawT.variance),
      thetaDt: ou.theta * step,
      ouVar: eulerOuStationaryVariance(ou, step),
      ouExactSd: ouStationarySd,
    };
  });

  /* ---- Fig. 1 and 2 */
  const timeGrid = Array.from({ length: 201 }, (_, i) => (i * T) / 200);
  const gbmMeanCurve = timeGrid.map((t) => ({ x: t, y: gbmLaw(gbm, t).mean }));
  const band = [ou.m - 2 * ouStationarySd, ou.m + 2 * ouStationarySd];
  const shownPath = walk.shown[0];
  const bandCurve = (lawAt, q) => timeGrid.map((t) => ({ x: t, y: t === 0 ? lawAt(0).mean : lawAt(t).quantile(q) }));
  const empiricalBand = (ensemble) =>
    recordTimes.slice(1).flatMap((t, i) => [
      { x: t, y: quantile(ensemble.at[i + 1], 0.05) },
      { x: t, y: quantile(ensemble.at[i + 1], 0.95) },
    ]);
  const gAt = (t) => gbmLaw(gbm, t);
  const oAt = (t) => ouLaw(ou, t);
  // Room above the highest path, so that no path touches the frame.
  const fanTop = Math.ceil((1.04 * Math.max(gAt(T).quantile(0.95), ...walk.shown.flatMap((p) => Array.from(p.gbmEuler)))) / 50) * 50;

  /* ---- Fig. 3 */
  const sdPoints = (ensemble) => recordTimes.slice(1).map((t, i) => ({ x: t, y: Math.sqrt(sampleMoments(ensemble.at[i + 1]).variance) }));

  /* ---- Fig. 4 */
  const pullRng = createRandom(seed + 2);
  const pullSteps = P.pullHorizon * P.stepsPerUnit;
  const pullPaths = P.starts.map((x0) => {
    const next = incrementSource('rademacher', pullRng.uniform, dt);
    return eulerPath('ou', { ...ou, y0: x0 }, Array.from({ length: pullSteps }, next), dt);
  });
  const pullGrid = Array.from({ length: 121 }, (_, i) => (i * P.pullHorizon) / 120);
  const pullMeans = P.starts.map((x0) => pullGrid.map((t) => ({ x: t, y: ouLaw({ ...ou, y0: x0 }, t).mean })));

  /* ---- Table 3 */
  const sim = (ensemble) => {
    const end = ensemble.at[last];
    const m = sampleMoments(end);
    const avg = sampleMoments(ensemble.average);
    return {
      mean: m.mean,
      sd: Math.sqrt(m.variance),
      median: quantile(end, 0.5),
      q05: quantile(end, 0.05),
      q95: quantile(end, 0.95),
      below: end.filter((v) => v < gbm.y0).length / end.length,
      avgMean: avg.mean,
      avgSd: Math.sqrt(avg.variance),
      barrier: ensemble.minimum.filter((v) => v <= P.barrier).length / ensemble.minimum.length,
    };
  };
  const gS = sim(walk.gbmEuler);
  const oS = sim(walk.ouEuler);
  const two = (a, b, d = 2) => [fmt(a, d), fmt(b, d)];
  const featureRows = [
    { name: `Mean at ${tex(`T = ${T}`)}`, gbm: two(gS.mean, gLawT.mean), ou: two(oS.mean, oLawT.mean) },
    { name: `Standard deviation at ${tex('T')}`, gbm: two(gS.sd, Math.sqrt(gLawT.variance)), ou: two(oS.sd, Math.sqrt(oLawT.variance)) },
    { name: `Median at ${tex('T')}`, gbm: two(gS.median, gLawT.median), ou: two(oS.median, oLawT.median) },
    { name: `5% quantile at ${tex('T')}`, gbm: two(gS.q05, gLawT.quantile(0.05)), ou: two(oS.q05, oLawT.quantile(0.05)) },
    { name: `95% quantile at ${tex('T')}`, gbm: two(gS.q95, gLawT.quantile(0.95)), ou: two(oS.q95, oLawT.quantile(0.95)) },
    { name: `Share ending below the start, ${tex(`Y_T \\lt ${gbm.y0}`)}`, gbm: [pct(gS.below), pct(gLawT.cdf(gbm.y0))], ou: [pct(oS.below), pct(oLawT.cdf(ou.y0))] },
    { name: `Mean of the time average ${tex('\\bar{Y}_T')}`, gbm: two(gS.avgMean, timeAverageMean('gbm', gbm, T)), ou: two(oS.avgMean, timeAverageMean('ou', ou, T)) },
    {
      name: `Standard deviation of ${tex('\\bar{Y}_T')}`,
      gbm: two(gS.avgSd, Math.sqrt(timeAverageVariance('gbm', gbm, T))),
      ou: two(oS.avgSd, Math.sqrt(timeAverageVariance('ou', ou, T))),
    },
    {
      name: `Share of paths reaching ${P.barrier} by ${tex('T')}`,
      gbm: [pct(gS.barrier), pct(gbmBarrierProbability(gbm, P.barrier, T))],
      ou: [pct(oS.barrier, 2), '—'],
    },
  ];

  /* ---- Table 4 */
  const reversionRows = P.reversionHorizons.map((h, i) => {
    const run = simulateEnsemble({ paths: P.reversionPaths, horizon: h, stepsPerUnit: P.reversionSteps, gbm, ou, recordTimes: [h], seed: seed + 3 + i, noise: 'gaussian' });
    const summary = (slopes) => {
      const rates = Array.from(slopes, (b) => reversionRate(b, run.dt));
      const m = sampleMoments(rates);
      return { mean: m.mean, sd: Math.sqrt(m.variance), positive: rates.filter((r) => r > 0).length / rates.length };
    };
    return { T: h, ou: summary(run.ouExact.slope), gbm: summary(run.gbmExact.slope) };
  });

  /* ================================================================ exercise 2 */

  const L = P.lambdas;
  const total = L.reduce((s, l) => s + l, 0);
  const constant = limitConstant(total, 60);
  const distanceRows = P.distanceNs.map((n) => {
    const tv = totalVariation(n, L, P.cutoff);
    if (tv.unaccounted > 1e-12) throw new Error(`[hw12] the enumeration misses ${tv.unaccounted} of the mass at n = ${n}`);
    const m = multinomialMoments(n, L);
    return {
      n,
      distance: tv.distance,
      totalDistance: binomialTotalVariation(n, total, 60),
      bound: couplingBound(n, L),
      crude: (total * total) / n,
      variance: m.variances[0],
      correlation: m.correlation(0, 1),
    };
  });
  for (const r of distanceRows) {
    if (Math.abs(r.distance - r.totalDistance) > 1e-12) throw new Error(`[hw12] the joint and total distances differ at n = ${r.n}`);
    if (r.distance > r.bound) throw new Error(`[hw12] the coupling bound fails at n = ${r.n}`);
  }

  const totalItems = P.totalNs.map((n) => {
    const xs = Array.from({ length: 13 }, (_, x) => x);
    return {
      n,
      distance: distanceRows.find((r) => r.n === n).distance,
      binomial: xs.map((x) => (x <= n ? multinomialPmf(n, [total], [x]) : 0)),
      poisson: xs.map((x) => poissonProductPmf([total], [x])),
    };
  });

  const cell = P.factorCell;
  const limit = poissonProductPmf(L, cell);
  const factorRows = P.factorNs.map((n) => {
    const f = pmfFactors(n, L, cell);
    return { n, falling: Math.exp(f.falling), remainder: Math.exp(f.remainder), pmf: multinomialPmf(n, L, cell), limit };
  });

  const trialRows = P.trialNs.map((n, i) => {
    const draws = simulateCounts(n, L, P.trialReplicates, createRandom(seed + 10 + i).uniform);
    const cells = [...countVectors(L.length, 12)].map((c) => ({ c, key: c.join(','), q: poissonProductPmf(L, c) })).sort((a, b) => b.q - a.q);
    const index = new Map(cells.map((c, j) => [c.key, j]));
    const observed = new Array(cells.length + 1).fill(0);
    for (const d of draws) {
      const j = index.get(d.join(','));
      observed[j === undefined ? cells.length : j] += 1;
    }
    const expected = cells.map((c) => P.trialReplicates * c.q);
    expected.push(P.trialReplicates - expected.reduce((s, v) => s + v, 0));
    const chi = pooledChiSquare(observed, expected, { minExpected: 5 });
    return {
      n,
      mean: draws.reduce((s, d) => s + d[0], 0) / draws.length,
      correlation: pearson(draws.map((d) => d[0]), draws.map((d) => d[1])),
      cells: chi.bins.length,
      chi,
    };
  });

  /* ================================================================ exercise 3 */

  const lawList = [LAWS.exponential, LAWS.uniform, LAWS.normal, LAWS.laplace, LAWS.pareto, LAWS.poisson];
  const kGrid = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4];
  const empirical = {};
  lawList.forEach((law, i) => {
    if (!law.draw) return;
    const { uniform } = createRandom(seed + 40 + i);
    const xs = Array.from({ length: P.draws }, () => law.draw(uniform));
    empirical[law.id] = kGrid.map((k) => ({ x: k, y: xs.filter((x) => Math.abs(x - law.mean) >= k * law.sd - 1e-12).length / xs.length }));
  });
  for (const law of lawList) {
    for (const k of kGrid) if (law.twoSided(k) > Math.min(1, 1 / (k * k)) + 1e-12) throw new Error(`[hw12] ${law.name} breaks Chebyshev's bound`);
  }

  const extremal = chebyshevExtremal(2);
  const chebRows = [
    ...lawList.map((law) => ({ name: law.name, kind: law.kind, tail: (k) => law.twoSided(k) })),
    { name: 'Three-point law, k₀ = 2', kind: 'discrete', tail: (k) => extremal.twoSided(k) },
    { name: 'Chebyshev’s bound 1/k²', kind: '', tail: (k) => 1 / (k * k), total: true },
  ];
  const nonNegative = lawList.filter((l) => l.nonNegative);
  const markovRows = [
    ...nonNegative.map((law) => ({ name: law.name, kind: law.kind, tail: (r) => law.upper(r * law.mean) })),
    { name: 'Two-point law on {0, 2μ}', kind: 'discrete', tail: (r) => (r <= 2 ? 0.5 : 0) },
    { name: 'Markov’s bound μ/a', kind: '', tail: (r) => 1 / r, total: true },
  ];

  const empiricalRow = (name, values) => {
    const c2 = empiricalTails(values, { a: 0, k: 2 });
    const c3 = empiricalTails(values, { k: 3 });
    const nonneg = values.every((v) => v >= 0);
    return {
      name,
      n: values.length,
      k2: c2.twoSided,
      k3: c3.twoSided,
      a2: nonneg ? empiricalTails(values, { a: 2 * c2.mean }).upper : NaN,
      a4: nonneg ? empiricalTails(values, { a: 4 * c2.mean }).upper : NaN,
    };
  };
  const empiricalRows = [
    empiricalRow(`GBM, ${'S'}(${T})`, walk.gbmEuler.at[last]),
    empiricalRow(`OU, X(${T})`, walk.ouEuler.at[last]),
    empiricalRow('GBM, time average', walk.gbmEuler.average),
    empiricalRow('OU, time average', walk.ouEuler.average),
  ];
  for (const r of empiricalRows) {
    if (r.k2 > 0.25 || r.k3 > 1 / 9 || r.a2 > 0.5 || r.a4 > 0.25) throw new Error(`[hw12] an empirical tail of ${r.name} breaks a bound`);
  }

  /* ================================================================ output */

  const source = readFileSync(fileURLToPath(new URL('../../src/lib/diffusions.js', import.meta.url)), 'utf8');

  const html = {
    listing: renderModelListing(source),
    drive: renderDrivePanels({ path: shownPath, dt, gbm, ou, gbmMean: gbmMeanCurve, ouMean: { upper: band[1], lower: band[0] }, horizon: T, id: 'fig-drive', width: buildWidth }),
    moments: renderMomentsTable(momentRows),
    euler: renderEulerTable(eulerRows, { T }),
    fans: renderFanPanels({
      items: [
        {
          key: 'gbm',
          title: `Geometric Brownian motion ${tex('S(t)')}`,
          svgTitle: 'Paths and quantiles of geometric Brownian motion',
          desc: `${P.shown} simulated paths of geometric Brownian motion (S(0) = ${gbm.y0}, μ = ${gbm.mu}, σ = ${gbm.sigma}), its exact mean and its exact 5% and 95% quantiles (dashed), and the empirical 5% and 95% quantiles of ${int(P.paths)} paths at every multiple of 0.2 (rings). The band widens and drifts upwards, asymmetrically: the upper quantile runs away from the mean, the lower one stays above zero.`,
          paths: walk.shown.map((p) => p.gbmEuler),
          empirical: empiricalBand(walk.gbmEuler),
          mean: gbmMeanCurve,
          lower: bandCurve(gAt, 0.05),
          upper: bandCurve(gAt, 0.95),
          yLabel: 'S(t)',
          labels: true,
        },
        {
          key: 'ou',
          title: `Ornstein–Uhlenbeck process ${tex('X(t)')}`,
          svgTitle: 'Paths and quantiles of the Ornstein–Uhlenbeck process',
          desc: `${P.shown} simulated paths of the Ornstein–Uhlenbeck process (X(0) = ${ou.y0}, θ = ${ou.theta}, m = ${ou.m}, σ = ${ou.sigma}), its exact mean and its exact 5% and 95% quantiles (dashed), and the empirical quantiles of ${int(P.paths)} paths (rings), on the same scale as the left panel. The band opens within the first unit of time and then stays put.`,
          paths: walk.shown.map((p) => p.ouEuler),
          empirical: empiricalBand(walk.ouEuler),
          mean: timeGrid.map((t) => ({ x: t, y: oAt(t).mean })),
          lower: bandCurve(oAt, 0.05),
          upper: bandCurve(oAt, 0.95),
          yLabel: 'X(t)',
        },
      ],
      dt,
      horizon: T,
      yDomain: [0, fanTop],
      id: 'fig-fans',
      width: P.panelWidth,
    }),
    spread: renderSpread({
      gbmPoints: sdPoints(walk.gbmEuler),
      ouPoints: sdPoints(walk.ouEuler),
      gbmCurve: timeGrid.map((t) => ({ x: t, y: Math.sqrt(gAt(t).variance) })),
      ouCurve: timeGrid.map((t) => ({ x: t, y: Math.sqrt(oAt(t).variance) })),
      ouLimit: ouStationarySd,
      horizon: T,
      id: 'fig-spread',
      width: buildWidth,
    }),
    pull: renderPull({ paths: pullPaths, means: pullMeans, ou, band, horizon: P.pullHorizon, dt, id: 'fig-pull', width: buildWidth }),
    features: renderFeaturesTable(featureRows),
    reversion: renderReversionTable(reversionRows, { theta: ou.theta, mu: gbm.mu }),
    totals: renderTotalPanels({ items: totalItems, total, id: 'fig-totals', width: P.narrowWidth }),
    factors: renderFactorsTable(factorRows, { cell, total }),
    distance: renderDistanceTable(distanceRows),
    distanceFig: renderDistanceChart({ rows: distanceRows, constant, total, id: 'fig-distance', width: buildWidth }),
    trials: renderSimulationTable(trialRows, P.trialReplicates),
    chebyshev: renderChebyshevPanels({ laws: lawList, empirical, kMax: 4, id: 'fig-chebyshev', width: P.panelWidth }),
    chebTable: renderChebyshevTable(chebRows, P.ks),
    markov: renderMarkovPanels({ laws: nonNegative, rMax: 6, id: 'fig-markov', width: P.panelWidth }),
    markovTable: renderMarkovTable(markovRows, P.ratios),
    empirical: renderEmpiricalTable(empiricalRows),
    parameters: renderParametersTable([
      ['Master seed', String(seed), 'Each study adds a fixed offset'],
      ['Geometric Brownian motion', `S(0) = ${gbm.y0}, μ = ${gbm.mu}, σ = ${gbm.sigma}`, 'Exercise 1; Tables 1 to 4, Figures 1 to 3'],
      ['Ornstein–Uhlenbeck process', `X(0) = ${ou.y0}, θ = ${ou.theta}, m = ${ou.m}, σ = ${ou.sigma}`, 'Exercise 1; σ equals σ·S(0) of the GBM, so both start with the same local volatility'],
      ['Horizon and step', `T = ${T}, Δ = 1/${P.stepsPerUnit}`, `${int(T * P.stepsPerUnit)} steps per path`],
      ['Paths per ensemble', int(P.paths), 'Rademacher and Gaussian increments; Tables 1 and 3, Figures 2 and 3, Table 10'],
      ['Starting levels of Figure 4', P.starts.join(', '), `Horizon ${P.pullHorizon}`],
      ['Reversion study', `${int(P.reversionPaths)} paths, Δ = 1/${P.reversionSteps}`, `T = ${P.reversionHorizons.join(', ')}; Gaussian increments, exact schemes; Table 4`],
      ['Multinomial rates', `λ = (${L.join(', ')}), Λ = ${total}`, 'Exercise 2; every n'],
      ['Simulated trials', `${int(P.trialReplicates)} replicates`, `n = ${P.trialNs.join(', ')}; Table 7`],
      ['Draws per law', int(P.draws), 'Exercise 3; Figure 8'],
    ]),
  };

  const tokens = {};
  const token = (key, value) => {
    tokens[key] = String(value);
  };

  token('params.mu', gbm.mu);
  token('params.sigma', gbm.sigma);
  token('params.theta', ou.theta);
  token('params.m', ou.m);
  token('params.ouSigma', ou.sigma);
  token('params.y0', gbm.y0);
  token('params.T', T);
  token('params.steps', int(T * P.stepsPerUnit));
  token('params.stepsPerUnit', P.stepsPerUnit);
  token('params.paths', int(P.paths));
  token('params.barrier', P.barrier);
  token('params.reversionPaths', int(P.reversionPaths));

  const nu = gbm.mu - 0.5 * gbm.sigma ** 2;
  token('gbm.nu', fmt(nu, 3));
  token('gbm.mean', fmt(gLawT.mean, 2));
  token('gbm.sd', fmt(Math.sqrt(gLawT.variance), 2));
  token('gbm.median', fmt(gLawT.median, 2));
  token('gbm.below', pct(gLawT.cdf(gbm.y0)));
  token('gbm.simMean', fmt(gS.mean, 2));
  token('gbm.simSd', fmt(gS.sd, 2));
  token('gbm.barrier', pct(gbmBarrierProbability(gbm, P.barrier, T)));
  token('gbm.simBarrier', pct(gS.barrier));
  token('gbm.q95', fmt(gLawT.quantile(0.95), 1));
  token('gbm.q05', fmt(gLawT.quantile(0.05), 1));
  const nuHigh = gbm.mu - 0.5 * P.sigmaHigh ** 2;
  token('gbm.sigmaHigh', P.sigmaHigh);
  token('gbm.nuHigh', fmt(nuHigh, 3));
  const below = (t) => gbmLaw({ ...gbm, sigma: P.sigmaHigh }, t).cdf(gbm.y0);
  token('gbm.highBelow5', pct(below(5)));
  token('gbm.highBelow50', pct(below(50)));
  token('gbm.highMean50', int(gbmLaw({ ...gbm, sigma: P.sigmaHigh }, 50).mean));
  token('gbm.highMedian50', fmt(gbmLaw({ ...gbm, sigma: P.sigmaHigh }, 50).median, 1));

  token('ou.sd', fmt(ouStationarySd, 1));
  token('ou.halfLife', fmt(ouHalfLife(ou.theta), 3));
  token('ou.bandLow', fmt(band[0], 0));
  token('ou.bandHigh', fmt(band[1], 0));
  token('ou.simSd', fmt(oS.sd, 2));
  token('ou.exactSd', fmt(Math.sqrt(oLawT.variance), 2));
  token('ou.barrier', pct(oS.barrier, 2));
  token('ou.avgSd', fmt(oS.avgSd, 2));
  token('ou.avgSdExact', fmt(Math.sqrt(timeAverageVariance('ou', ou, T)), 2));
  token('ou.corr1', fmt(Math.exp(-ou.theta), 3));
  token('gbm.avgSd', fmt(gS.avgSd, 2));

  const ksMax = Math.max(...momentRows.map((r) => r.ks.d));
  const pMin = Math.min(...momentRows.map((r) => r.ks.p));
  token('ks.max', fmt(ksMax, 4));
  token('ks.pmin', pText(pMin));
  token('ks.noise', fmt(1.358 / Math.sqrt(P.paths), 4));
  // The value of the walk at T has K + 1 atoms; the largest, at the centre, bounds the Kolmogorov distance from below.
  const K = T * P.stepsPerUnit;
  token('ks.atom', fmt(0.5 * binomialPmf(K, K / 2, 0.5), 4));
  token('ks.atomFull', fmt(binomialPmf(K, K / 2, 0.5), 4));
  token('ks.values', int(K + 1));

  const coarse = eulerRows[0];
  token('euler.coarseOu', Number.isFinite(coarse.ouVar) ? fmt(Math.sqrt(coarse.ouVar), 2) : 'infinite');
  const quarter = eulerRows[1];
  token('euler.quarterOu', fmt(Math.sqrt(quarter.ouVar), 2));
  const fine = eulerRows.find((r) => r.label === `1/${P.stepsPerUnit}`);
  token('euler.fineGbmErr', sci(Math.abs(Math.sqrt(fine.gbm.variance) / fine.gbmExactSd - 1), 2));
  token('euler.fineOuErr', sci(Math.abs(Math.sqrt(fine.ouVar) / fine.ouExactSd - 1), 2));

  const rev = (h) => reversionRows.find((r) => r.T === h);
  token('rev.ou5', fmt(rev(5).ou.mean, 2));
  token('rev.ou100', fmt(rev(100).ou.mean, 2));
  token('rev.gbm5', fmt(rev(5).gbm.mean, 2));
  token('rev.gbm100', fmt(rev(100).gbm.mean, 3));
  token('rev.gbmPositive5', pct(rev(5).gbm.positive, 0));
  for (const h of P.reversionHorizons) token(`rev.ouBias${h}`, fmt(rev(h).ou.mean - ou.theta, 3));

  token('mult.l1', L[0]);
  token('mult.l2', L[1]);
  token('mult.total', total);
  token('mult.totalSq', fmt(total * total, 2));
  token('mult.constant', fmt(constant, 4));
  const dAt = (n) => distanceRows.find((r) => r.n === n);
  token('mult.d10', fmt(dAt(10).distance, 4));
  token('mult.d100', fmt(dAt(100).distance, 5));
  token('mult.d1000', sci(dAt(1000).distance, 3));
  token('mult.ratio', fmt((total * total) / constant, 1));
  token('mult.corr10', fmt(dAt(10).correlation, 4));
  token('mult.corr1000', fmt(dAt(1000).correlation, 5));
  token('mult.cell', `(${cell.join(', ')})`);
  token('mult.limit', fmt(limit, 6));
  const tAt = (n) => trialRows.find((r) => r.n === n);
  token('trials.p10', pText(tAt(10).chi.p));
  token('trials.p100', pText(tAt(100).chi.p));
  token('trials.p1000', pText(tAt(1000).chi.p));
  token('trials.replicates', int(P.trialReplicates));

  token('ineq.normal2', fmt(LAWS.normal.twoSided(2), 4));
  token('ineq.normal3', fmt(LAWS.normal.twoSided(3), 4));
  token('ineq.laplace3', fmt(LAWS.laplace.twoSided(3), 4));
  token('ineq.pareto3', fmt(LAWS.pareto.twoSided(3), 4));
  token('ineq.exp3', fmt(LAWS.exponential.twoSided(3), 4));
  token('ineq.exp10', fmt(LAWS.exponential.upper(10), 6));
  token('ineq.pareto10', fmt(LAWS.pareto.upper(10 * LAWS.pareto.mean), 6));
  token('ineq.draws', int(P.draws));

  // Monte Carlo precision of the GBM mean of Table 3, by Chebyshev and by the CLT.
  const sdT = Math.sqrt(gLawT.variance);
  token('mc.sd', fmt(sdT, 1));
  token('mc.chebHalf', fmt(sdT / Math.sqrt(P.paths * 0.05), 2));
  token('mc.cltHalf', fmt((Z_95 * sdT) / Math.sqrt(P.paths), 2));
  token('mc.error', fmt(Math.abs(gS.mean - gLawT.mean), 2));
  token('mc.chebN', int(chebyshevSampleSize(sdT, 1, 0.05)));
  token('mc.cltN', int(normalSampleSize(sdT, 1, Z_95)));
  token('mc.ratio', fmt(1 / (0.05 * Z_95 * Z_95), 1));

  return { html, tokens };
}
