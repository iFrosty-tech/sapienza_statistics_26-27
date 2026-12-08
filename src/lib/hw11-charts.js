/**
 * The build-time tables and charts of homework 9: the arrival and
 * interarrival times of a simulated Poisson process against their exact laws
 * (exercise 1), and the regression parabola against the regression line
 * (exercise 2).
 */

import { renderHistogram, renderScatter } from './charts.js';
import { fmt, int, sciHtml } from './penetration-charts.js';
import { tex } from './welford-charts.js';
import { panels } from './integration-charts.js';
import { evaluatePolynomial } from './polynomial-regression.js';
import { binCounts } from './poisson.js';

const th = (s, cls = '') => `<th scope="col"${cls ? ` class="${cls}"` : ''}>${s}</th>`;
const td = (s, cls = 'is-number') => `<td${cls ? ` class="${cls}"` : ''}>${s}</td>`;
const table = (cls, head, rows) =>
  `<table class="data-table data-table--hw04 data-table--compact data-table--math data-table--regression ${cls}"><thead><tr>${head.join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;

/** A p-value as a decimal down to 0.0001 and in scientific notation below. */
export const pValue = (p) => (p === 0 ? '&lt; 10<sup>−300</sup>' : p >= 1e-4 ? fmt(p, 4) : sciHtml(p, 2));

/** A coefficient with a sign in TeX: + 0.0345 or - 4.068. */
const signed = (v, digits) => `${v < 0 ? '-' : '+'} ${fmt(Math.abs(v), digits)}`;

/** The equation of a fitted polynomial in the page's notation. */
export function polynomialEquation(coef, digits = [3, 4, 5]) {
  const [a, b, c] = coef;
  let s = `\\hat{y} = ${fmt(a, digits[0]).replace('−', '-')} ${signed(b, digits[1])}\\,x`;
  if (c !== undefined) s += ` ${signed(c, digits[2])}\\,x^2`;
  return s;
}

/** Points of a polynomial on a grid of the x domain, for a curve of renderScatter. */
export function polynomialCurve(coef, [x0, x1], steps = 120) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / steps;
    return { x, y: evaluatePolynomial(coef, x) };
  });
}

/* ------------------------------------------------------------------ exercise 1 */

/** Fig. 1: a few paths of N(t), right-continuous steps, with their mean λt. */
export function renderSamplePaths({ paths, rate, horizon, id, width }) {
  const top = Math.max(...paths.map((times) => times.filter((t) => t <= horizon).length));
  const yMax = Math.max(top, rate * horizon) + 1;
  const curves = paths.map((times) => {
    const points = [{ x: 0, y: 0 }];
    let n = 0;
    for (const t of times) {
      if (t > horizon) break;
      points.push({ x: t, y: n });
      n += 1;
      points.push({ x: t, y: n });
    }
    points.push({ x: horizon, y: n });
    return { points };
  });
  const arrivals = paths.map((times, k) => ({
    key: `path-${k}`,
    points: [...times].filter((t) => t <= horizon).map((t, i) => ({ x: t, y: i + 1 })),
  }));
  return renderScatter({
    id,
    width,
    height: Math.round(width * 0.55),
    title: `${paths.length} paths of a Poisson process of rate ${rate}`,
    desc: `${paths.length} simulated paths of the counting process N(t) on [0, ${horizon}], each a right-continuous staircase that rises by one at every arrival (marked by a point). The dashed line is the mean E[N(t)] = ${rate}t. The paths scatter around it, and the gaps between their steps vary at random.`,
    series: arrivals,
    curves,
    lines: [{ x1: 0, y1: 0, x2: horizon, y2: rate * horizon, dash: '7 4', label: `E[N(t)] = ${rate}t` }],
    xDomain: [0, horizon],
    yDomain: [0, yMax],
    radius: 2.6,
    xLabel: 'Time t',
    yLabel: 'Number of arrivals N(t)',
  });
}

/** Expected counts of a sample of size n in equal-width bins under a distribution function. */
function expectedCounts(n, edges, cdf) {
  return edges.slice(0, -1).map((a, i) => n * (cdf(edges[i + 1]) - cdf(a)));
}

/** A histogram of a sample against the exact expected count of every bin. */
function lawHistogram({ values, law, edges, id, title, desc, width, height, xLabel, labelEvery, yLabel = 'Count' }) {
  const observed = binCounts(values, edges);
  const expected = expectedCounts(values.length, edges, law.cdf);
  const every = labelEvery ?? Math.ceil(edges.length / 8);
  return renderHistogram({
    id,
    title,
    desc,
    width,
    height,
    bins: observed.map((o, i) => ({ label: '', observed: o, expected: expected[i] })),
    edgeTicks: edges.map((e, i) => ({ at: i, label: fmt(e, e % 1 === 0 ? 0 : 1) })).filter((_, i) => i % every === 0),
    xLabel,
    yLabel,
  });
}

/** Fig. 2: the pooled interarrival times against the exponential law. */
export function renderGapHistogram({ gaps, law, rate, edges, id, width }) {
  return lawHistogram({
    values: gaps,
    law,
    edges,
    id,
    width,
    height: Math.round(width * 0.5),
    title: 'The interarrival times against the exponential law',
    desc: `Histogram of ${int(gaps.length)} simulated interarrival times in bins of width ${fmt(edges[1] - edges[0], 2)}, with the count each bin should hold under the exponential law of rate ${rate} drawn as a stepped line. The bars follow the line closely, falling by the same factor from each bin to the next.`,
    xLabel: 'Interarrival time w',
  });
}

/** Fig. 3: the empirical log-survival function of the interarrival times against the line −λw. */
export function renderLogSurvival({ gaps, rate, grid, id, width }) {
  const sorted = Float64Array.from(gaps).sort();
  const n = sorted.length;
  let i = 0;
  const points = [];
  for (const w of grid) {
    while (i < n && sorted[i] <= w) i += 1;
    const above = n - i;
    if (above < 20) break;
    points.push({ x: w, y: Math.log(above / n) });
  }
  const xMax = grid.at(-1);
  // Room below the end of the line for its label.
  const yMin = Math.floor(Math.min(-rate * xMax, ...points.map((p) => p.y))) - 1.5;
  return renderScatter({
    id,
    width,
    height: Math.round(width * 0.5),
    title: 'The logarithm of the empirical survival function of the interarrival times',
    desc: `The natural logarithm of the share of the ${int(n)} simulated interarrival times that exceed w, for w on a grid of step ${fmt(grid[1] - grid[0], 2)}, against the straight line −${rate}w that the exponential law of rate ${rate} predicts. The points lie on the line: the survival function decays exponentially, at the rate of the process.`,
    series: [{ key: 'empirical', points }],
    lines: [{ x1: 0, y1: 0, x2: xMax, y2: -rate * xMax, dash: '7 4', label: `ln P(W > w) = −${rate}w`, labelSide: 'above' }],
    xDomain: [0, xMax],
    yDomain: [yMin, 0.5],
    xLabel: 'w',
    yLabel: 'ln P̂(W > w)',
  });
}

/** Fig. 4: the arrival times T_k against their Erlang laws, one panel per k. */
export function renderArrivalPanels({ rows, rate, id, width }) {
  return panels(
    rows.map((r) => {
      const span = r.law.mean + 4.5 * Math.sqrt(r.law.variance);
      const step = span <= 3 ? 0.1 : span <= 6 ? 0.2 : 0.5;
      const edges = Array.from({ length: Math.ceil(span / step) + 1 }, (_, i) => +(i * step).toFixed(10));
      return {
        title: `${tex(`T_{${r.k}}`)}, ${r.k === 1 ? 'exponential' : `Erlang(${r.k}, ${rate})`}`,
        svg: lawHistogram({
          values: r.values,
          law: r.law,
          edges,
          id: `${id}-${r.k}`,
          width,
          height: Math.round(width * 0.62),
          title: `The arrival time T${r.k} against its ${r.k === 1 ? 'exponential' : 'Erlang'} law`,
          desc: `Histogram of ${int(r.values.length)} simulated values of the ${r.k === 1 ? 'first' : `${r.k}th`} arrival time, with the count each bin should hold under the Gamma law of shape ${r.k} and rate ${rate} drawn as a stepped line. Mean ${fmt(r.moments.mean, 3)} against ${fmt(r.law.mean, 3)}.`,
          xLabel: 't',
          // Narrow panels have no room for the axis title; the caption says the bars are counts.
          yLabel: '',
          labelEvery: Math.max(1, Math.round(edges.length / 5)),
        }),
      };
    }),
    2,
  );
}

/** Table 1: N(t) at one time against the Poisson law; the last row pools the upper tail. */
export function renderCountTable({ rows, paths, mean }) {
  const head = [
    th(tex('k')),
    th('Observed count', 'is-number'),
    th('Observed share', 'is-number'),
    th(`${tex(`P(N = k)`)}, Poisson(${fmt(mean, 0)})`, 'is-number'),
    th('Expected count', 'is-number'),
  ];
  const body = rows.map(
    (r) => `<tr><th scope="row">${r.label}</th>${td(int(r.observed))}${td(fmt(r.observed / paths, 4))}${td(fmt(r.expected / paths, 4))}${td(fmt(r.expected, 1))}</tr>`,
  );
  return table('', head, body);
}

/** Table 2: moments and the Kolmogorov–Smirnov test of every simulated time against its exact law. */
export function renderTimesTable(rows) {
  const head = [
    th('Variable'),
    th('Exact law'),
    th('Sample size', 'is-number'),
    th('Mean', 'is-number'),
    th('Exact mean', 'is-number'),
    th('Variance', 'is-number'),
    th('Exact variance', 'is-number'),
    th(tex('D_n'), 'is-number'),
    th(tex('p'), 'is-number'),
  ];
  return table(
    '',
    head,
    rows.map(
      (r) =>
        `<tr><th scope="row" class="is-nowrap">${r.name}</th><td class="is-nowrap">${r.lawName}</td>${td(int(r.ks.n))}${td(fmt(r.moments.mean, 4))}${td(fmt(r.law.mean, 4))}${td(fmt(r.moments.variance, 4))}${td(fmt(r.law.variance, 4))}${td(fmt(r.ks.d, 4))}${td(pValue(r.ks.p))}</tr>`,
    ),
  );
}

/** Table 3: the Bernoulli grid of slot width h against the Poisson process. */
export function renderGridTable(rows, rate) {
  const head = [
    th(tex('\\lambda h')),
    th(tex('h'), 'is-number'),
    th('Mean gap', 'is-number'),
    th('Variance of the gap', 'is-number'),
    th(tex('(1 - \\lambda h)/\\lambda^2'), 'is-number'),
    th(`Exact distance ${tex('1 - e^{-\\lambda h}')}`, 'is-number'),
    th(`Simulated ${tex('D_n')}`, 'is-number'),
    th(tex('p'), 'is-number'),
  ];
  const body = rows.map(
    (r) =>
      `<tr><th scope="row">${fmt(r.p, 3)}</th>${td(fmt(r.h, 4))}${td(fmt(r.moments.mean, 4))}${td(fmt(r.moments.variance, 4))}${td(fmt((1 - r.p) / (rate * rate), 4))}${td(fmt(r.exact, 4))}${td(fmt(r.ks.d, 4))}${td(pValue(r.ks.p))}</tr>`,
  );
  body.push(
    `<tr class="data-table__total"><th scope="row">${tex('\\to 0')}</th>${td(tex('\\to 0'))}${td(fmt(1 / rate, 4))}${td(fmt(1 / (rate * rate), 4))}${td(fmt(1 / (rate * rate), 4))}${td('0')}${td('')}${td('')}</tr>`,
  );
  return table('', head, body);
}

/* ------------------------------------------------------------------ exercise 2 */

/** Fig. 5: Galton's heights with the regression line and the regression parabola. */
export function renderGaltonFits({ points, cmp, id, width }) {
  const domain = [61, 75];
  const line = cmp.linear.coef;
  return renderScatter({
    id,
    width,
    height: width,
    square: true,
    title: "Galton's heights with the regression line and the regression parabola",
    desc: `Scatter plot of the heights of ${int(points.length)} adult children against the mid-parent height, in inches, each point moved at random within its one-inch class. The regression line (dotted) and the regression parabola (solid) are nearly indistinguishable across the range of the data: R² rises from ${fmt(cmp.linear.r2, 4)} for the line to ${fmt(cmp.quadratic.r2, 4)} for the parabola.`,
    series: [{ key: 'pairs', points }],
    lines: [{ x1: domain[0], y1: line[0] + line[1] * domain[0], x2: domain[1], y2: line[0] + line[1] * domain[1], dash: '2 3', label: 'Line', labelSide: 'below' }],
    curves: [{ points: polynomialCurve(cmp.quadratic.coef, [63.5, 73.5]), label: 'Parabola', labelAt: 'start', labelSide: 'above' }],
    xDomain: domain,
    yDomain: domain,
    xLabel: 'Mid-parent height (in)',
    yLabel: 'Child height (in)',
  });
}

/** Fig. 6: line and parabola on Anscombe's quartet and on two samples of Y = X². */
export function renderFitPanels({ sets, id, width }) {
  return panels(
    sets.map((s) => {
      const xs = s.x;
      const ys = s.y;
      const xd = s.xDomain;
      const yd = s.yDomain;
      const line = s.cmp.linear.coef;
      const curves = s.cmp.identifiable ? [{ points: polynomialCurve(s.cmp.quadratic.coef, xd) }] : [];
      const r2q = s.cmp.identifiable ? fmt(s.cmp.quadratic.r2, 3) : 'not identifiable';
      return {
        title: `${s.title}: ${tex('r^2 =')} ${fmt(s.cmp.r2, 3)}, ${tex('R^2_{q} =')} ${r2q}`,
        svg: renderScatter({
          id: `${id}-${s.key}`,
          width,
          height: Math.round(width * 0.75),
          title: `${s.title}: line and parabola`,
          desc: `${int(xs.length)} pairs with the regression line (dotted)${s.cmp.identifiable ? ' and the regression parabola (solid)' : '; the parabola is not identifiable, because x takes only two distinct values'}. r² = ${fmt(s.cmp.r2, 3)}${s.cmp.identifiable ? `, R² of the parabola = ${fmt(s.cmp.quadratic.r2, 3)}` : ''}.`,
          series: [{ key: 'pairs', points: Array.from(xs, (x, i) => ({ x, y: ys[i] })) }],
          lines: [{ x1: xd[0], y1: line[0] + line[1] * xd[0], x2: xd[1], y2: line[0] + line[1] * xd[1], dash: '2 3' }],
          curves,
          xDomain: xd,
          yDomain: yd,
          radius: xs.length > 50 ? 1.8 : 3.2,
          xLabel: 'x',
          yLabel: 'y',
        }),
      };
    }),
    2,
  );
}

/** Table 4: the line and the parabola fitted to Galton's heights. */
export function renderGaltonFitTable(cmp) {
  const head = [th('Model'), th('Fitted equation'), th('Residual sum of squares (in²)', 'is-number'), th(tex('R^2'), 'is-number'), th(`Adjusted ${tex('R^2')}`, 'is-number')];
  const row = (name, fit) =>
    `<tr><th scope="row">${name}</th><td>${tex(polynomialEquation(fit.coef))}</td>${td(fmt(fit.sse, 1))}${td(fmt(fit.r2, 5))}${td(fmt(fit.adjR2, 5))}</tr>`;
  const centred = cmp.quadratic.centred;
  return table('data-table--text', head, [
    row('Line', cmp.linear),
    row('Parabola', cmp.quadratic),
    `<tr><th scope="row">Parabola, standardised</th><td>${tex(`\\hat{y} = ${fmt(centred[0], 3)} ${signed(centred[1], 4)}\\,u ${signed(centred[2], 4)}\\,u^2`)}</td>${td(fmt(cmp.quadratic.sse, 1))}${td(fmt(cmp.quadratic.r2, 5))}${td(fmt(cmp.quadratic.adjR2, 5))}</tr>`,
  ]);
}

/** Table 5: r², R² of the parabola and the quantities that separate them, on every data set. */
export function renderR2Table(rows) {
  const head = [
    th('Data set'),
    th(tex('n'), 'is-number'),
    th(tex('r^2 = R^2_{\\ell}'), 'is-number'),
    th(tex('R^2_{q}'), 'is-number'),
    th(tex('r^2(y, \\hat{y}_q)'), 'is-number'),
    th(tex('r^2(y, x^2)'), 'is-number'),
    th(tex('r^2_{y x^2 \\cdot x}'), 'is-number'),
    th(`${tex('p')} of ${tex('c = 0')}`, 'is-number'),
  ];
  const dash = td('—');
  const body = rows.map((r) => {
    const c = r.cmp;
    const head2 = `<th scope="row" class="is-nowrap">${r.name}</th>${td(int(c.n))}${td(fmt(c.r2, 4))}`;
    if (!c.identifiable) return `<tr>${head2}${dash}${dash}${td(fmt(c.rX2 ** 2, 4))}${dash}${dash}</tr>`;
    return `<tr>${head2}${td(fmt(c.quadratic.r2, 4))}${td(fmt(c.rFitted ** 2, 4))}${td(fmt(c.rX2 ** 2, 4))}${td(fmt(c.partial, 4))}${td(pValue(c.p))}</tr>`;
  });
  return table('', head, body);
}

/** Table 6: the excess of the parabola over the line when the true regression is a line. */
export function renderQuadraticNullTable(rows, replicates) {
  const head = [
    th(tex('n')),
    th(`Mean of ${tex('R^2_q - R^2_{\\ell}')}`, 'is-number'),
    th(`Mean of ${tex('r^2_{y x^2 \\cdot x}')}`, 'is-number'),
    th(tex('1/(n-2)'), 'is-number'),
    th('F test rejects at 5%', 'is-number'),
  ];
  const body = rows.map(
    (r) => `<tr><th scope="row">${int(r.n)}</th>${td(fmt(r.meanIncrement, 5))}${td(fmt(r.meanShare, 5))}${td(fmt(r.theory, 5))}${td(`${fmt(100 * r.rejected, 1)}%`)}</tr>`,
  );
  return table('', head, body).replace('<thead>', `<caption class="visually-hidden">${int(replicates)} replicates per row</caption><thead>`);
}
