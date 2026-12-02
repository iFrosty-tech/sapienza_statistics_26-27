/**
 * Build-time figure provider of homework 8, correlation and regression
 * (called by src/build/site-plugin.js).
 *
 * The regression lines are computed from the data; the simulated samples
 * (standard-unit panels, Y = X², the null law of r) are seeded.
 *
 * Figure ids (<!-- @figure id=… --> markers of homework/10/index.html)
 *   moments        Table 1, the moments of Galton's sample
 *   galton         Fig. 1, Galton's heights with both regression lines
 *   lines          Table 2, the two regression lines
 *   standardised   Fig. 2, the two lines in standard units for three correlations
 *   verification   Table 3, r against the signed geometric mean of the slopes
 *   decomposition  Table 4, the sums of squares of the regression of child on parent
 *   anscombe       Fig. 3, Anscombe's quartet
 *   counterexample Table 5, Y = X² on {−1, 0, 1}
 *   parabola       Fig. 4, Y = X² for X uniform on (−1, 1)
 *   nullLaw        Table 6, the sampling law of r under independence
 *   parameters     Table A1, the parameters of the computation
 *
 * Tokens ({{fig.<key>}}); every value is a display string.
 */

import { GALTON } from '../../src/data/galton.js';
import { ANSCOMBE } from '../../src/data/anscombe.js';
import { correlatedNormalSample, expandCounts, jointMoments, nullCorrelationStudy, regressionLines } from '../../src/lib/regression.js';
import { createRandom } from '../../src/lib/random.js';
import { spearman } from '../../src/lib/stats.js';
import {
  renderAnscombePanels,
  renderCounterexampleTable,
  renderDecompositionTable,
  renderGaltonScatter,
  renderLinesTable,
  renderMomentsTable,
  renderNullTable,
  renderParabola,
  renderStandardisedPanels,
  renderVerificationTable,
} from '../../src/lib/hw10-charts.js';
import { fmt, int, renderParametersTable, sci } from '../../src/lib/penetration-charts.js';

/** Every number the page quotes follows from these parameters. */
export const PARAMS = Object.freeze({
  seed: 20261202, // the master seed; each study adds a fixed offset
  jitter: 0.45, // half-width of the uniform displacement of Galton's points in Fig. 1 (in)
  panelSize: 200, // simulated pairs per standard-unit panel of Fig. 2
  panelRhos: [0.9, 0.4, -0.6], // population correlations of the three panels
  parabolaSize: 300, // simulated pairs of Fig. 4
  nullNs: [10, 30, 100, 1000], // sample sizes of Table 6
  nullReplicates: 10000, // replicates per sample size
  buildWidth: 640, // pixel width of the printed charts
  panelWidth: 300,
});

/** Standardises a sample to mean 0 and standard deviation 1 (divisor n). */
function standardise(xs) {
  const n = xs.length;
  const m = xs.reduce((s, v) => s + v, 0) / n;
  const sd = Math.sqrt(xs.reduce((s, v) => s + (v - m) ** 2, 0) / n);
  return xs.map((v) => (v - m) / sd);
}

/**
 * @returns {Promise<{ html: Record<string, string>, tokens: Record<string, string> }>}
 */
export default async function provide() {
  const P = PARAMS;
  const { seed, buildWidth } = P;

  /* ---- Galton */
  const galton = expandCounts(GALTON.parent, GALTON.child, GALTON.counts);
  const G = regressionLines(galton.xs, galton.ys);
  const jitterRng = createRandom(seed);
  const shake = () => (2 * jitterRng.uniform() - 1) * P.jitter;
  const galtonPoints = galton.xs.map((x, i) => ({ x: x + shake(), y: galton.ys[i] + shake() }));

  /* ---- standard units, three correlations */
  const samples = P.panelRhos.map((rho, k) => {
    const raw = correlatedNormalSample({ n: P.panelSize, rho, seed: seed + 1 + k });
    const xs = standardise(raw.xs);
    const ys = standardise(raw.ys);
    return { rho, title: `Simulated, ρ = ${String(rho).replace('-', '−')}`, xs, ys, L: regressionLines(xs, ys), points: xs.map((x, i) => ({ x, y: ys[i] })) };
  });

  /* ---- Anscombe */
  const anscombe = ANSCOMBE.map((s) => ({ ...s, L: regressionLines(s.x, s.y) }));

  /* ---- Y = X² */
  const uniform = createRandom(seed + 4).uniform;
  const px = Array.from({ length: P.parabolaSize }, () => 2 * uniform() - 1);
  const py = px.map((x) => x * x);
  const parabola = regressionLines(px, py);
  const xValues = [-1, 0, 1];
  const yValues = [0, 1];
  const joint = [
    [0, 1 / 3],
    [1 / 3, 0],
    [0, 1 / 3],
  ];
  const counter = jointMoments(xValues, yValues, joint);

  /* ---- the identity r = ±√(b b') on every data set of the page */
  const verificationRows = [
    { name: 'Galton', L: G },
    ...anscombe.map((s) => ({ name: `Anscombe ${s.key}`, L: s.L })),
    ...samples.map((s) => ({ name: `Normal, ρ = ${String(s.rho).replace('-', '−')}`, L: s.L })),
    { name: 'Y = X²', L: parabola },
  ].map((row) => ({ ...row, difference: Math.abs(row.L.geometricMean - row.L.r) }));

  /* ---- the sampling law of r under independence */
  const nullRows = nullCorrelationStudy({ ns: P.nullNs, replicates: P.nullReplicates, seed: seed + 5 });

  const html = {
    moments: renderMomentsTable(G.moments, GALTON.unit),
    galton: renderGaltonScatter({ points: galtonPoints, L: G, id: 'fig-galton', width: buildWidth, jitter: P.jitter }),
    lines: renderLinesTable(G),
    standardised: renderStandardisedPanels({ samples, id: 'fig-standard', width: P.panelWidth }),
    verification: renderVerificationTable(verificationRows),
    decomposition: renderDecompositionTable(G, GALTON.unit),
    anscombe: renderAnscombePanels({ sets: anscombe, id: 'fig-anscombe', width: P.panelWidth }),
    counterexample: renderCounterexampleTable({ xValues, yValues, joint, moments: counter }),
    parabola: renderParabola({ points: px.map((x, i) => ({ x, y: py[i] })), L: parabola, id: 'fig-parabola', width: buildWidth }),
    nullLaw: renderNullTable(nullRows, P.nullReplicates),
    parameters: renderParametersTable([
      ['Master seed', String(seed), 'Each study adds a fixed offset'],
      ['Galton pairs', int(G.moments.n), 'Galton (1886), Table I; Tables 1 to 4 and Figure 1'],
      ['Jitter', `±${P.jitter} in`, 'Display only, Figure 1; every statistic uses the recorded values'],
      ['Standard-unit panels', `${P.panelSize} pairs`, `Bivariate normal, ρ = ${P.panelRhos.join(', ').replace(/-/g, '−')}; Figure 2`],
      ['Parabola sample', `${P.parabolaSize} pairs`, 'X uniform on (−1, 1), Y = X²; Figure 4'],
      ['Null law of r', `${int(P.nullReplicates)} replicates`, `Independent normal pairs, n = ${P.nullNs.map(int).join(', ')}; Table 6`],
    ]),
  };

  const tokens = {};
  const token = (key, value) => {
    tokens[key] = String(value);
  };
  const m = G.moments;
  token('params.jitter', P.jitter);
  token('params.panelSize', int(P.panelSize));
  token('galton.n', int(m.n));
  token('galton.meanX', fmt(m.meanX, 2));
  token('galton.meanY', fmt(m.meanY, 2));
  token('galton.sdX', fmt(m.sdX, 3));
  token('galton.sdY', fmt(m.sdY, 3));
  token('galton.cov', fmt(m.cov, 3));
  token('galton.r', fmt(G.r, 4));
  token('galton.r2', fmt(G.r2, 4));
  token('galton.r2pct', fmt(100 * G.r2, 1));
  token('galton.b', fmt(G.yOnX.b, 4));
  token('galton.a', fmt(G.yOnX.a, 2));
  token('galton.bPrime', fmt(G.xOnY.b, 4));
  token('galton.aPrime', fmt(G.xOnY.a, 2));
  token('galton.product', fmt(G.product, 4));
  token('galton.sqrt', fmt(G.geometricMean, 4));
  token('galton.diff', sci(verificationRows[0].difference, 1));
  token('galton.inverse', fmt(1 / G.xOnY.b, 3));
  token('galton.spearman', fmt(spearman(galton.xs, galton.ys), 4));
  // Regression towards the mean: predictions for a tall parent and for a tall child.
  const tall = 72;
  token('galton.tall', tall);
  token('galton.predChild', fmt(G.yOnX.a + G.yOnX.b * tall, 1));
  token('galton.predParent', fmt(G.xOnY.a + G.xOnY.b * tall, 1));
  token('galton.aboveParent', fmt(tall - m.meanX, 1));
  token('galton.aboveChild', fmt(G.yOnX.b * (tall - m.meanX), 1));

  token('anscombe.r', fmt(anscombe[0].L.r, 3));
  token('anscombe.a', fmt(anscombe[0].L.yOnX.a, 2));
  token('anscombe.b', fmt(anscombe[0].L.yOnX.b, 3));
  token('anscombe.spearman.III', fmt(spearman(anscombe[2].x, anscombe[2].y), 3));

  token('parabola.n', int(P.parabolaSize));
  token('parabola.r', fmt(parabola.r, 3));
  token('counter.cov', fmt(counter.cov, 0));

  token('null.replicates', int(P.nullReplicates));
  const at = (n) => nullRows.find((r) => r.n === n);
  token('null.sd100', fmt(at(100).sd, 4));
  token('null.theory100', fmt(at(100).theory, 4));
  token('null.sd1000', fmt(at(1000).sd, 4));
  token('null.beyond10', `${fmt(100 * at(10).beyond, 1)}%`);
  token('null.beyond1000', `${fmt(100 * at(1000).beyond, 1)}%`);
  token('null.galtonZ', fmt(G.r * Math.sqrt(m.n - 1), 1));

  const maxDiff = Math.max(...verificationRows.map((r) => r.difference));
  token('verify.count', verificationRows.length);
  token('verify.maxDiff', sci(maxDiff, 1));

  return { html, tokens };
}
