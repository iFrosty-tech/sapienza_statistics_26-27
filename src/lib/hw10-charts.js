/**
 * The build-time tables and charts of homework 8: correlation, the two
 * regression lines, the identity r = ±√(b_{y|x} b_{x|y}), and independence
 * against uncorrelation.
 */

import { renderScatter } from './charts.js';
import { fmt, int, sciHtml } from './penetration-charts.js';
import { tex } from './welford-charts.js';
import { panels } from './integration-charts.js';
import { clipSegment } from './regression.js';

const th = (s, cls = '') => `<th scope="col"${cls ? ` class="${cls}"` : ''}>${s}</th>`;
const td = (s, cls = 'is-number') => `<td${cls ? ` class="${cls}"` : ''}>${s}</td>`;
const table = (cls, head, rows) =>
  `<table class="data-table data-table--hw04 data-table--compact ${cls}"><thead><tr>${head.join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;

/** The equation of a line in the page's notation, e.g. ŷ = 23.94 + 0.6463 x. */
export const lineEquation = (lhs, rhs, { a, b }, digits = 4) =>
  `\\hat{${lhs}} = ${fmt(a, 3).replace('−', '-')} ${b < 0 ? '-' : '+'} ${fmt(Math.abs(b), digits)}\\,${rhs}`;

/**
 * The two regression lines of a sample as clipped segments of a plot:
 * y on x across the x domain, and x on y across the y domain.
 */
export function regressionSegments(L, xDomain, yDomain, labels = {}) {
  const box = { x0: xDomain[0], x1: xDomain[1], y0: yDomain[0], y1: yDomain[1] };
  const yx = clipSegment({ x1: xDomain[0], y1: L.yOnX.a + L.yOnX.b * xDomain[0], x2: xDomain[1], y2: L.yOnX.a + L.yOnX.b * xDomain[1] }, box);
  const xy = clipSegment({ x1: L.xOnY.a + L.xOnY.b * yDomain[0], y1: yDomain[0], x2: L.xOnY.a + L.xOnY.b * yDomain[1], y2: yDomain[1] }, box);
  return [
    yx && { ...yx, label: labels.yOnX, labelSide: labels.yOnXSide },
    xy && { ...xy, label: labels.xOnY, dash: '2 3' },
  ].filter(Boolean);
}

/* ------------------------------------------------------------------ figures */

/** Fig. 1: Galton's 928 pairs, jittered within their one-inch classes, with both regression lines and the diagonal. */
export function renderGaltonScatter({ points, L, id, width, jitter }) {
  const domain = [61, 75];
  return renderScatter({
    id,
    width,
    height: width,
    square: true,
    title: "Galton's heights with the two regression lines",
    desc: `Scatter plot of the heights of ${int(points.length)} adult children against the mid-parent height, in inches, each point moved at random by up to ${jitter} inch within its class so that coincident pairs remain visible. The regression line of child on parent, slope ${fmt(L.yOnX.b, 3)}, is flatter than the dashed diagonal of slope 1; the dotted regression line of parent on child is steeper. The two lines cross at the point of the means, (${fmt(L.moments.meanX, 2)}, ${fmt(L.moments.meanY, 2)}).`,
    series: [{ key: 'pairs', points }],
    identity: true,
    lines: regressionSegments(L, domain, domain, { yOnX: 'Child on parent', yOnXSide: 'below', xOnY: 'Parent on child' }),
    xDomain: domain,
    yDomain: domain,
    xLabel: 'Mid-parent height (in)',
    yLabel: 'Child height (in)',
  });
}

/** Fig. 2: the two regression lines in standard units, for samples of three correlations. */
export function renderStandardisedPanels({ samples, id, width }) {
  const domain = [-3.5, 3.5];
  return panels(
    samples.map((s, i) => ({
      title: tex(`\\rho = ${s.rho},\\; r = ${fmt(s.L.r, 3).replace('−', '-')}`),
      svg: renderScatter({
        id: `${id}-${i}`,
        width,
        height: width,
        square: true,
        title: s.title,
        desc: `${int(s.points.length)} simulated pairs in standard units with sample correlation ${fmt(s.L.r, 3)}; the solid regression line of y on x has slope r, the dotted regression line of x on y has slope 1/r, and the two lines meet at the origin.`,
        series: [{ key: 'pairs', points: s.points }],
        lines: regressionSegments(s.L, domain, domain),
        xDomain: domain,
        yDomain: domain,
        xLabel: 'x (standard units)',
        yLabel: 'y (standard units)',
      }),
    })),
    3,
  );
}

/** Fig. 3: Anscombe's quartet, four data sets with the same regression line. */
export function renderAnscombePanels({ sets, id, width }) {
  const xDomain = [2, 20];
  const yDomain = [2, 14];
  return panels(
    sets.map((s, i) => ({
      title: s.name,
      svg: renderScatter({
        id: `${id}-${i}`,
        width,
        height: Math.round(width * 0.72),
        title: `Anscombe's ${s.name.toLowerCase()}`,
        desc: `The eleven pairs of Anscombe's ${s.name.toLowerCase()} with their regression line of y on x, ŷ = ${fmt(s.L.yOnX.a, 2)} + ${fmt(s.L.yOnX.b, 3)} x, and correlation ${fmt(s.L.r, 3)}.`,
        series: [{ key: 'pairs', points: s.x.map((x, k) => ({ x, y: s.y[k] })) }],
        lines: regressionSegments(s.L, xDomain, yDomain).slice(0, 1),
        xDomain,
        yDomain,
        xLabel: 'x',
        yLabel: 'y',
        radius: 3.2,
      }),
    })),
    2,
  );
}

/** Fig. 4: Y = X² with X uniform on (−1, 1): a perfect dependence that the correlation does not see. */
export function renderParabola({ points, L, id, width }) {
  const xDomain = [-1.1, 1.1];
  const yDomain = [-0.1, 1.1];
  return renderScatter({
    id,
    width,
    height: Math.round(width * 0.6),
    title: 'Y = X² for X uniform on (−1, 1)',
    desc: `${int(points.length)} simulated pairs (X, X²) with X uniform on (−1, 1). Y is a function of X, so the two variables are as dependent as variables can be, yet the sample correlation is ${fmt(L.r, 3)} and the regression line of y on x is nearly horizontal.`,
    series: [{ key: 'pairs', points }],
    lines: regressionSegments(L, xDomain, yDomain, { yOnX: 'y on x' }).slice(0, 1),
    xDomain,
    yDomain,
    xLabel: 'X',
    yLabel: 'Y = X²',
  });
}

/* ------------------------------------------------------------------ tables */

/** Table 1: the moments of Galton's sample. */
export function renderMomentsTable(m, unit) {
  const head = [th('Quantity'), th('Symbol'), th('Value', 'is-number')];
  const row = (q, s, v) => `<tr><th scope="row">${q}</th><td>${tex(s)}</td>${td(v)}</tr>`;
  return table('data-table--regression data-table--text', head, [
    row('Number of pairs', 'n', int(m.n)),
    row(`Mean mid-parent height (${unit})`, '\\bar{x}', fmt(m.meanX, 3)),
    row(`Mean child height (${unit})`, '\\bar{y}', fmt(m.meanY, 3)),
    row(`Standard deviation, mid-parent (${unit})`, 's_x', fmt(m.sdX, 3)),
    row(`Standard deviation, child (${unit})`, 's_y', fmt(m.sdY, 3)),
    row(`Covariance (${unit}²)`, 's_{xy}', fmt(m.cov, 4)),
    row('Correlation coefficient', 'r = s_{xy}/(s_x s_y)', fmt(m.r, 4)),
  ]);
}

/** Table 2: the two regression lines of Galton's sample. */
export function renderLinesTable(L) {
  const head = [th('Regression'), th('Equation'), th('Slope', 'is-number'), th('Intercept', 'is-number'), th('Slope formula')];
  return table('data-table--regression data-table--text', head, [
    `<tr><th scope="row">Child on parent</th><td>${tex(lineEquation('y', 'x', L.yOnX))}</td>${td(fmt(L.yOnX.b, 4))}${td(fmt(L.yOnX.a, 3))}<td>${tex('b = s_{xy}/s_x^2 = r\\,s_y/s_x')}</td></tr>`,
    `<tr><th scope="row">Parent on child</th><td>${tex(lineEquation('x', 'y', L.xOnY))}</td>${td(fmt(L.xOnY.b, 4))}${td(fmt(L.xOnY.a, 3))}<td>${tex("b' = s_{xy}/s_y^2 = r\\,s_x/s_y")}</td></tr>`,
  ]);
}

/** Table 3: r against the signed geometric mean of the two slopes, for every data set of the page. */
export function renderVerificationTable(rows) {
  const head = [
    th('Data set'),
    th(tex('b'), 'is-number'),
    th(tex("b'"), 'is-number'),
    th(tex("b\\,b'"), 'is-number'),
    th(tex("\\pm\\sqrt{b\\,b'}"), 'is-number'),
    th(tex('r'), 'is-number'),
    th('|Difference|', 'is-number'),
  ];
  const body = rows.map(
    (r) =>
      `<tr><th scope="row" class="is-nowrap">${r.name}</th>${td(fmt(r.L.yOnX.b, 5))}${td(fmt(r.L.xOnY.b, 5))}${td(fmt(r.L.product, 5))}${td(fmt(r.L.geometricMean, 5))}${td(fmt(r.L.r, 5))}${td(sciHtml(r.difference, 2))}</tr>`,
  );
  return table('data-table--regression', head, body);
}

/** Table 4: the analysis of variance of the regression of child on parent. */
export function renderDecompositionTable(L, unit) {
  const head = [th('Sum of squares'), th('Definition'), th(`Value (${unit}²)`, 'is-number'), th('Share of the total', 'is-number')];
  const row = (name, def, v) => `<tr><th scope="row">${name}</th><td>${tex(def)}</td>${td(fmt(v, 1))}${td(fmt(v / L.sst, 4))}</tr>`;
  return table('data-table--regression data-table--text', head, [
    row('Total', '\\sum (y_i - \\bar{y})^2', L.sst),
    row('Explained by the regression', '\\sum (\\hat{y}_i - \\bar{y})^2', L.ssr),
    row('Residual', '\\sum (y_i - \\hat{y}_i)^2', L.sse),
  ]);
}

/** Table 5: the joint law of X uniform on {−1, 0, 1} and Y = X², against the product of its margins. */
export function renderCounterexampleTable({ xValues, yValues, joint, moments }) {
  const frac = (p) => (Math.abs(p) < 1e-15 ? '0' : Math.abs(p - 1 / 3) < 1e-12 ? '1/3' : Math.abs(p - 1 / 9) < 1e-12 ? '1/9' : Math.abs(p - 2 / 9) < 1e-12 ? '2/9' : Math.abs(p - 2 / 3) < 1e-12 ? '2/3' : fmt(p, 4));
  const head = [th(tex('x')), ...yValues.map((y) => th(`${tex(`P(X = x, Y = ${y})`)}`, 'is-number')), th(tex('P(X = x)'), 'is-number'), ...yValues.map((y) => th(`${tex(`P(X = x)\\,P(Y = ${y})`)}`, 'is-number'))];
  const body = xValues.map(
    (x, i) =>
      `<tr><th scope="row">${tex(String(x))}</th>${joint[i].map((p) => td(frac(p))).join('')}${td(frac(moments.px[i]))}${moments.py.map((q) => td(frac(moments.px[i] * q))).join('')}</tr>`,
  );
  body.push(
    `<tr class="data-table__total"><th scope="row">${tex('P(Y = y)')}</th>${moments.py.map((q) => td(frac(q))).join('')}${td('1')}${yValues.map(() => td('')).join('')}</tr>`,
  );
  return table('data-table--regression', head, body);
}

/** Table 6: the sampling law of r for independent normal pairs. */
export function renderNullTable(rows, replicates) {
  const head = [
    th(tex('n')),
    th('Mean of r', 'is-number'),
    th('Standard deviation of r', 'is-number'),
    th(tex('1/\\sqrt{n-1}'), 'is-number'),
    th(tex('|r| > 1.96/\\sqrt{n-1}'), 'is-number'),
  ];
  const body = rows.map(
    (r) => `<tr><th scope="row">${int(r.n)}</th>${td(fmt(r.mean, 4))}${td(fmt(r.sd, 4))}${td(fmt(r.theory, 4))}${td(`${fmt(100 * r.beyond, 1)}%`)}</tr>`,
  );
  return table('data-table--regression', head, body).replace('<thead>', `<caption class="visually-hidden">${int(replicates)} replicates per row</caption><thead>`);
}
