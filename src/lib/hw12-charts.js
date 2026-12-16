/**
 * The build-time tables and charts of homework 10: geometric Brownian motion and the Ornstein–Uhlenbeck
 * process driven by the random walk of homework 3 (exercise 1), the Poisson limit of the multinomial law
 * (exercise 2), and Markov's and Chebyshev's inequalities against exact tails (exercise 3).
 *
 * Conventions of the site: plot red for what is simulated (paths, points), ink for what is computed (exact
 * means, quantiles, bounds), dashed ink for bounds and reference levels.
 */

import { renderHistogram, renderScatter } from './charts.js';
import { fmt, int, sciHtml } from './penetration-charts.js';
import { tex } from './welford-charts.js';
import { panels } from './integration-charts.js';
import { pValue } from './hw11-charts.js';

const th = (s, cls = '') => `<th scope="col"${cls ? ` class="${cls}"` : ''}>${s}</th>`;
const td = (s, cls = 'is-number') => `<td${cls ? ` class="${cls}"` : ''}>${s}</td>`;
const table = (cls, head, rows, groups = '') =>
  `<table class="data-table data-table--hw04 data-table--compact data-table--math data-table--regression ${cls}"><thead>${groups}<tr>${head.join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;

/** Every `every`-th point of a grid path, the last always kept, as { x: t, y }. */
export function thinPath(values, dt, every = 1) {
  const out = [];
  for (let k = 0; k < values.length; k += every) out.push({ x: k * dt, y: values[k] });
  if ((values.length - 1) % every !== 0) out.push({ x: (values.length - 1) * dt, y: values.at(-1) });
  return out;
}

/** A smooth curve of a function on [a, b]. */
const curveOf = (f, [a, b], steps = 160) => Array.from({ length: steps + 1 }, (_, i) => ({ x: a + ((b - a) * i) / steps, y: f(a + ((b - a) * i) / steps) }));

/** Nice bounds of a set of values with a margin, rounded to `step`. */
function domainOf(values, step, pad = 0.04) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const m = (hi - lo) * pad;
  return [Math.floor((lo - m) / step) * step, Math.ceil((hi + m) / step) * step];
}

/* ------------------------------------------------------------------ exercise 1 */

/**
 * Listing 1: the update of the walk and the three pairs of coefficients, cut from the source of
 * src/lib/diffusions.js with its line numbers, so that the printed code is the code that runs. The lines that
 * differ between the models (their drift and diffusion) are marked.
 */
export function renderModelListing(source) {
  const all = source.split(/\r?\n/);
  const cut = (start, isEnd) => {
    const i = all.findIndex((line) => line.startsWith(start));
    if (i < 0) throw new Error(`renderModelListing: no line starting with "${start}"`);
    const j = all.findIndex((line, k) => k >= i && isEnd(line));
    return { first: i + 1, lines: all.slice(i, j + 1) };
  };
  const blocks = [cut('export const MODELS = {', (l) => l === '};'), cut('export const eulerStep', (l) => l.endsWith(';'))];
  const core = /^\s*(drift|diffusion): /;
  return blocks
    .map(({ first, lines }) =>
      lines
        .map((line, i) => `<span class="listing__line"${core.test(line) ? ' data-core="true"' : ''}><span class="listing__no" aria-hidden="true">${first + i}</span>${line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') || ' '}</span>`)
        .join(''),
    )
    .join('<span class="listing__gap" aria-hidden="true"></span>');
}

/**
 * Fig. 1: one path of the random walk of homework 3, rescaled to Brownian motion, and the GBM and OU paths it
 * drives through the Euler scheme, one above the other on a common time axis.
 */
export function renderDrivePanels({ path, dt, gbm, ou, gbmMean, ouMean, horizon, id, width, every = 2 }) {
  const height = Math.round(width * 0.34);
  const w = thinPath(path.w, dt, every);
  const s = thinPath(path.gbmEuler, dt, every);
  const x = thinPath(path.ouEuler, dt, every);
  const steps = Math.round(horizon / dt);
  const common = { width, height, xDomain: [0, horizon], xLabel: 'Time t' };
  return panels(
    [
      {
        title: `(a) The rescaled random walk ${tex('W(t) = \\sqrt{\\Delta}\\,(X_1 + \\dots + X_k)')}, ${tex('X_i = \\pm 1')}`,
        svg: renderScatter({
          ...common,
          id: `${id}-w`,
          title: 'The rescaled random walk of homework 3',
          desc: `One path of the Rademacher random walk of homework 3 with ${int(steps)} steps of ±√Δ, Δ = ${fmt(dt, 3)}, an approximation of Brownian motion on [0, ${horizon}]. The dashed line is the level 0.`,
          series: [{ key: 'w', points: w, connect: true, mark: 'none' }],
          lines: [{ x1: 0, y1: 0, x2: horizon, y2: 0, dash: '6 4' }],
          yDomain: domainOf(path.w, 0.5),
          yLabel: 'W(t)',
        }),
      },
      {
        title: `(b) Geometric Brownian motion, ${tex(`\\mu = ${gbm.mu},\\ \\sigma = ${gbm.sigma}`)}`,
        svg: renderScatter({
          ...common,
          id: `${id}-gbm`,
          title: 'The geometric Brownian motion driven by the same walk',
          desc: `The Euler path of geometric Brownian motion with S(0) = ${gbm.y0}, μ = ${gbm.mu} and σ = ${gbm.sigma}, driven by the increments of panel (a). Its steps are proportional to its level: it wanders further when it is high. The dashed curve is the mean S(0)e^(μt).`,
          series: [{ key: 'gbm', points: s, connect: true, mark: 'none' }],
          curves: [{ points: gbmMean, dash: '6 4', label: 'E[S(t)]', labelSide: 'below' }],
          yDomain: domainOf([...path.gbmEuler, ...gbmMean.map((p) => p.y)], 10),
          yLabel: 'S(t)',
        }),
      },
      {
        title: `(c) Ornstein–Uhlenbeck process, ${tex(`\\theta = ${ou.theta},\\ m = ${ou.m},\\ \\sigma = ${ou.sigma}`)}`,
        svg: renderScatter({
          ...common,
          id: `${id}-ou`,
          title: 'The Ornstein–Uhlenbeck process driven by the same walk',
          desc: `The Euler path of the Ornstein–Uhlenbeck process with X(0) = ${ou.y0}, θ = ${ou.theta}, m = ${ou.m} and σ = ${ou.sigma}, driven by the same increments. Each excursion is pulled back towards m. The dashed lines are m and m ± 2σ/√(2θ), the band of 95% of the stationary law.`,
          series: [{ key: 'ou', points: x, connect: true, mark: 'none' }],
          lines: [
            { x1: 0, y1: ou.m, x2: horizon, y2: ou.m, dash: '6 4' },
            { x1: 0, y1: ouMean.upper, x2: horizon, y2: ouMean.upper, dash: '2 3' },
            { x1: 0, y1: ouMean.lower, x2: horizon, y2: ouMean.lower, dash: '2 3' },
          ],
          yDomain: domainOf([...path.ouEuler, ouMean.upper, ouMean.lower], 10),
          yLabel: 'X(t)',
        }),
      },
    ],
    1,
  );
}

/**
 * Fig. 2: the fan of each process on a common scale: a few simulated paths, the exact mean and the exact 5% and
 * 95% quantiles (ink), and the empirical quantiles of the ensemble at the record times (rings).
 */
export function renderFanPanels({ items, dt, horizon, yDomain, id, width, every = 4 }) {
  return panels(
    items.map((it) => ({
      title: it.title,
      svg: renderScatter({
        id: `${id}-${it.key}`,
        width,
        height: Math.round(width * 0.9),
        title: it.svgTitle,
        desc: it.desc,
        series: [
          ...it.paths.map((p, i) => ({ key: `p${i}`, points: thinPath(p, dt, every), connect: true, mark: 'none' })),
          { key: 'q', points: it.empirical, mark: 'ring' },
        ],
        // A narrow band would stack the three labels on one another: only a band wide enough carries them.
        curves: [
          { points: it.mean, label: it.labels ? 'mean' : undefined },
          { points: it.lower, dash: '6 4', label: it.labels ? '5%' : undefined, labelSide: 'below' },
          { points: it.upper, dash: '6 4', label: it.labels ? '95%' : undefined },
        ],
        xDomain: [0, horizon],
        yDomain,
        radius: 3,
        xLabel: 'Time t',
        yLabel: it.yLabel,
      }),
    })),
    2,
  );
}

/** Fig. 3: the standard deviation across paths at the record times against the exact curves of the two processes. */
export function renderSpread({ gbmPoints, ouPoints, gbmCurve, ouCurve, ouLimit, horizon, id, width }) {
  const top = Math.ceil(Math.max(...gbmCurve.map((p) => p.y), ...gbmPoints.map((p) => p.y)) / 20) * 20 + 10;
  return renderScatter({
    id,
    width,
    height: Math.round(width * 0.55),
    title: 'The spread of the two processes across paths',
    desc: `The standard deviation of the simulated values at each record time (points for geometric Brownian motion, rings for the Ornstein–Uhlenbeck process) against the exact curves. The spread of geometric Brownian motion grows without bound, exponentially; that of the Ornstein–Uhlenbeck process levels off at σ/√(2θ) = ${fmt(ouLimit, 1)}.`,
    series: [
      { key: 'gbm', label: 'GBM, simulated', points: gbmPoints },
      { key: 'ou', label: 'OU, simulated', points: ouPoints, mark: 'ring' },
    ],
    curves: [
      { points: gbmCurve, label: 'SD of S(t), exact' },
      { points: ouCurve, label: 'SD of X(t), exact', labelSide: 'below' },
    ],
    lines: [{ x1: 0, y1: ouLimit, x2: horizon, y2: ouLimit, dash: '6 4', label: 'σ/√(2θ)', labelSide: 'above' }],
    legend: true,
    xDomain: [0, horizon],
    yDomain: [0, top],
    xLabel: 'Time t',
    yLabel: 'Standard deviation',
  });
}

/** Fig. 4: OU paths started at several levels, with their exact means and the stationary band. */
export function renderPull({ paths, means, ou, band, horizon, dt, id, width, every = 2 }) {
  const values = paths.flatMap((p) => Array.from(p));
  return renderScatter({
    id,
    width,
    height: Math.round(width * 0.5),
    title: 'The pull of the Ornstein–Uhlenbeck process towards its long-run mean',
    desc: `${paths.length} Ornstein–Uhlenbeck paths with θ = ${ou.theta}, m = ${ou.m} and σ = ${ou.sigma}, started at different levels, with their exact means m + (x₀ − m)e^(−θt) (ink). Every deviation from m halves in ln 2/θ = ${fmt(Math.LN2 / ou.theta, 3)} units of time, and after about one unit the paths share the stationary band m ± 2σ/√(2θ) (dashed).`,
    series: paths.map((p, i) => ({ key: `x${i}`, points: thinPath(p, dt, every), connect: true, mark: 'none' })),
    curves: means.map((points) => ({ points })),
    lines: [
      { x1: 0, y1: band[0], x2: horizon, y2: band[0], dash: '2 3' },
      { x1: 0, y1: band[1], x2: horizon, y2: band[1], dash: '2 3' },
      { x1: 0, y1: ou.m, x2: horizon, y2: ou.m, dash: '6 4', label: `m = ${ou.m}` },
    ],
    xDomain: [0, horizon],
    yDomain: domainOf(values, 10),
    xLabel: 'Time t',
    yLabel: 'X(t)',
  });
}

/** Table 1: the simulated values at T against the exact laws, for both noises and both schemes. */
export function renderMomentsTable(rows) {
  const head = [
    th('Process'),
    th('Increments'),
    th('Scheme'),
    th('Mean', 'is-number'),
    th('Exact mean', 'is-number'),
    th('SD', 'is-number'),
    th('Exact SD', 'is-number'),
    th(tex('D_n'), 'is-number'),
    th(tex('p'), 'is-number'),
  ];
  const body = rows.map(
    (r) =>
      `<tr><th scope="row" class="is-nowrap">${r.process}</th><td class="is-nowrap">${r.noise}</td><td class="is-nowrap">${r.scheme}</td>${td(fmt(r.mean, 2))}${td(fmt(r.exactMean, 2))}${td(fmt(r.sd, 2))}${td(fmt(r.exactSd, 2))}${td(fmt(r.ks.d, 4))}${td(pValue(r.ks.p))}</tr>`,
  );
  return table('', head, body);
}

/** Table 2: the exact moments of the Euler scheme against those of the diffusion, for several steps. */
export function renderEulerTable(rows, { T }) {
  const groups = `<tr><th scope="col"></th><th scope="colgroup" colspan="3" class="is-number">Geometric Brownian motion at ${tex(`T = ${T}`)}</th><th scope="colgroup" colspan="3" class="is-number">Ornstein–Uhlenbeck, stationary</th></tr>`;
  const head = [
    th(tex('\\Delta')),
    th('Mean', 'is-number'),
    th('SD', 'is-number'),
    th('Relative error of SD', 'is-number'),
    th(tex('\\theta\\Delta'), 'is-number'),
    th('SD', 'is-number'),
    th('Relative error of SD', 'is-number'),
  ];
  const body = rows.map((r) => {
    const ouSd = Number.isFinite(r.ouVar) ? fmt(Math.sqrt(r.ouVar), 3) : 'diverges';
    const ouErr = Number.isFinite(r.ouVar) ? sciHtml(Math.sqrt(r.ouVar) / r.ouExactSd - 1, 2) : '—';
    return `<tr><th scope="row" class="is-nowrap">${r.label}</th>${td(fmt(r.gbm.mean, 3))}${td(fmt(Math.sqrt(r.gbm.variance), 3))}${td(sciHtml(Math.sqrt(r.gbm.variance) / r.gbmExactSd - 1, 2))}${td(fmt(r.thetaDt, 3))}${td(ouSd)}${td(ouErr)}</tr>`;
  });
  body.push(
    `<tr class="data-table__total"><th scope="row">Exact ${tex('(\\Delta \\to 0)')}</th>${td(fmt(rows[0].gbmExactMean, 3))}${td(fmt(rows[0].gbmExactSd, 3))}${td('0')}${td(tex('\\to 0'))}${td(fmt(rows[0].ouExactSd, 3))}${td('0')}</tr>`,
  );
  return table('', head, body, groups);
}

/** Table 3: features of the trajectories of the two processes, simulated against exact. */
export function renderFeaturesTable(rows) {
  const groups = `<tr><th scope="col"></th><th scope="colgroup" colspan="2" class="is-number">Geometric Brownian motion</th><th scope="colgroup" colspan="2" class="is-number">Ornstein–Uhlenbeck</th></tr>`;
  const head = [th('Feature'), th('Simulated', 'is-number'), th('Exact', 'is-number'), th('Simulated', 'is-number'), th('Exact', 'is-number')];
  const body = rows.map(
    (r) => `<tr><th scope="row">${r.name}</th>${td(r.gbm[0])}${td(r.gbm[1])}${td(r.ou[0])}${td(r.ou[1])}</tr>`,
  );
  return table('', head, body, groups);
}

/** Table 4: the reversion rate estimated by least squares on paths of growing length. */
export function renderReversionTable(rows, { theta, mu }) {
  const groups = `<tr><th scope="col"></th><th scope="colgroup" colspan="3" class="is-number">Ornstein–Uhlenbeck, ${tex(`\\theta = ${theta}`)}</th><th scope="colgroup" colspan="3" class="is-number">Geometric Brownian motion, ${tex(`-\\mu = ${-mu}`)}</th></tr>`;
  const head = [
    th(`Length ${tex('T')}`),
    th(`Mean ${tex('\\hat\\theta')}`, 'is-number'),
    th(`SD of ${tex('\\hat\\theta')}`, 'is-number'),
    th(`${tex('\\hat\\theta \\gt 0')}`, 'is-number'),
    th(`Mean ${tex('\\hat\\theta')}`, 'is-number'),
    th(`SD of ${tex('\\hat\\theta')}`, 'is-number'),
    th(`${tex('\\hat\\theta \\gt 0')}`, 'is-number'),
  ];
  const body = rows.map(
    (r) =>
      `<tr><th scope="row">${r.T}</th>${td(fmt(r.ou.mean, 3))}${td(fmt(r.ou.sd, 3))}${td(`${fmt(100 * r.ou.positive, 1)}%`)}${td(fmt(r.gbm.mean, 3))}${td(fmt(r.gbm.sd, 3))}${td(`${fmt(100 * r.gbm.positive, 1)}%`)}</tr>`,
  );
  return table('', head, body, groups);
}

/* ------------------------------------------------------------------ exercise 2 */

/** Fig. 5: the law of the total S = N₁ + … + N_k, binomial, against its Poisson limit, for a few n. */
export function renderTotalPanels({ items, total, id, width }) {
  return panels(
    items.map((it) => ({
      title: `${tex(`n = ${it.n}`)}, ${tex(`d_{TV} = ${fmt(it.distance, 4)}`)}`,
      svg: renderHistogram({
        id: `${id}-${it.n}`,
        width,
        height: Math.round(width * 0.85),
        title: `The binomial law of the total for n = ${it.n} against the Poisson law`,
        desc: `Bars: the probabilities, in percent, of the total count S of the ${it.n} trials, binomial with n = ${it.n} and p = ${fmt(total / it.n, 4)}. Stepped line: the Poisson probabilities of mean Λ = ${total}. Total variation distance ${fmt(it.distance, 4)}.`,
        bins: it.binomial.map((b, x) => ({ label: String(x), observed: 100 * b, expected: 100 * it.poisson[x] })),
        labelEvery: 2,
        xLabel: 's',
        yLabel: '',
      }),
    })),
    3,
  );
}

/** Fig. 6: the total variation distance against n on logarithmic axes, with the coupling bound and the asymptote. */
export function renderDistanceChart({ rows, constant, total, id, width }) {
  const lx = (n) => Math.log10(n);
  const points = rows.map((r) => ({ x: lx(r.n), y: Math.log10(r.distance) }));
  const x0 = lx(rows[0].n);
  const x1 = lx(rows.at(-1).n);
  const bound = (x) => Math.log10(total * total) - x;
  const asym = (x) => Math.log10(constant) - x;
  return renderScatter({
    id,
    width,
    height: Math.round(width * 0.55),
    title: 'The total variation distance between the multinomial and the Poisson laws',
    desc: `The exact total variation distance between the multinomial counts and independent Poisson counts (points), on base-10 logarithmic axes, for n from ${int(rows[0].n)} to ${int(rows.at(-1).n)}. The points fall on a line of slope −1, the asymptote c/n with c = ${fmt(constant, 4)} (solid). The dashed line is the coupling bound Λ²/n = ${fmt(total * total, 2)}/n, of the same slope and ${fmt((total * total) / constant, 1)} times higher.`,
    series: [{ key: 'tv', points }],
    lines: [
      { x1: x0, y1: bound(x0), x2: x1, y2: bound(x1), dash: '6 4', label: 'Λ²/n, coupling bound' },
      { x1: x0, y1: asym(x0), x2: x1, y2: asym(x1), label: `${fmt(constant, 3)}/n`, labelSide: 'below' },
    ],
    xDomain: [Math.floor(x0), Math.ceil(x1)],
    yDomain: [Math.floor(Math.min(...points.map((p) => p.y), asym(x1))) - 0.5, Math.ceil(bound(x0)) + 0.2],
    xLabel: 'log₁₀ n',
    yLabel: 'log₁₀ of the distance',
  });
}

/** Table 6: the distance, its bounds and the dependence between the counts, as n grows. */
export function renderDistanceTable(rows) {
  const head = [
    th(tex('n')),
    th(`${tex('d_{TV}')}, joint`, 'is-number'),
    th(`${tex('d_{TV}')}, total`, 'is-number'),
    th(tex('n\\,d_{TV}'), 'is-number'),
    th('Coupling bound', 'is-number'),
    th(tex('\\Lambda^2/n'), 'is-number'),
    th(tex('\\operatorname{Var} N_1'), 'is-number'),
    th(tex('\\operatorname{Corr}(N_1, N_2)'), 'is-number'),
  ];
  const body = rows.map(
    (r) =>
      `<tr><th scope="row">${int(r.n)}</th>${td(sciHtml(r.distance, 4))}${td(sciHtml(r.totalDistance, 4))}${td(fmt(r.n * r.distance, 4))}${td(sciHtml(r.bound, 3))}${td(sciHtml(r.crude, 3))}${td(fmt(r.variance, 4))}${td(fmt(r.correlation, 4))}</tr>`,
  );
  return table('', head, body);
}

/** Table 5: the three factors of the multinomial probability of one cell, as n grows. */
export function renderFactorsTable(rows, { cell, total }) {
  const head = [
    th(tex('n')),
    th(tex('\\dfrac{n!}{(n-s)!\\,n^{s}}'), 'is-number'),
    th(tex('\\left(1 - \\Lambda/n\\right)^{n-s}'), 'is-number'),
    th(`${tex(`P(N = (${cell.join(', ')}))`)}`, 'is-number'),
    th('Relative error', 'is-number'),
  ];
  const body = rows.map(
    (r) => `<tr><th scope="row">${int(r.n)}</th>${td(fmt(r.falling, 6))}${td(fmt(r.remainder, 6))}${td(fmt(r.pmf, 6))}${td(sciHtml(r.pmf / r.limit - 1, 2))}</tr>`,
  );
  body.push(
    `<tr class="data-table__total"><th scope="row">${tex('\\infty')}</th>${td('1')}${td(`${tex(`e^{-${total}}`)} = ${fmt(Math.exp(-total), 6)}`)}${td(fmt(rows[0].limit, 6))}${td('0')}</tr>`,
  );
  return table('', head, body);
}

/** Table 7: simulated trials against the independent Poisson law, by Pearson's χ² test on the joint counts. */
export function renderSimulationTable(rows, replicates) {
  const head = [th(tex('n')), th('Replicates', 'is-number'), th('Mean of N₁', 'is-number'), th('Corr(N₁, N₂)', 'is-number'), th('Cells', 'is-number'), th(tex('\\chi^2'), 'is-number'), th(tex('p'), 'is-number')];
  const body = rows.map(
    (r) => `<tr><th scope="row">${int(r.n)}</th>${td(int(replicates))}${td(fmt(r.mean, 4))}${td(fmt(r.correlation, 4))}${td(int(r.cells))}${td(fmt(r.chi.statistic, 1))}${td(pValue(r.chi.p))}</tr>`,
  );
  return table('', head, body);
}

/* ------------------------------------------------------------------ exercise 3 */

/** A probability to four decimals, or in scientific notation below 10⁻³, so that a small tail never prints as 0.0000. */
const prob = (v) => (v === 0 || v >= 1e-3 ? fmt(v, 4) : sciHtml(v, 2));

/** Fig. 8: P(|X − μ| ≥ kσ) of each law against Chebyshev's bound 1/k², with simulated shares. */
export function renderChebyshevPanels({ laws, empirical, kMax, id, width }) {
  return panels(
    laws.map((law) => ({
      title: law.name,
      svg: renderScatter({
        id: `${id}-${law.id}`,
        width,
        height: Math.round(width * 0.66),
        title: `Chebyshev's bound against the tail of the ${law.name} law`,
        desc: `The exact probability P(|X − μ| ≥ kσ) for the ${law.name} law (solid), the bound 1/k² (dashed), ${empirical[law.id] ? 'and the shares of simulated values beyond kσ (points), ' : ''}for k from 0 to ${kMax}. The tail lies below the bound everywhere.`,
        series: empirical[law.id] ? [{ key: 'e', points: empirical[law.id] }] : [],
        curves: [
          { points: curveOf((k) => law.twoSided(k), [0.001, kMax], 400) },
          { points: curveOf((k) => Math.min(1, 1 / (k * k)), [1, kMax]), dash: '6 4', label: '1/k²' },
        ],
        xDomain: [0, kMax],
        yDomain: [0, 1.05],
        radius: 2.6,
        xLabel: 'k',
        yLabel: '',
      }),
    })),
    2,
  );
}

/** Fig. 7: P(X ≥ a) of each non-negative law against Markov's bound μ/a, a in units of the mean. */
export function renderMarkovPanels({ laws, rMax, id, width }) {
  return panels(
    laws.map((law) => ({
      title: law.name,
      svg: renderScatter({
        id: `${id}-${law.id}`,
        width,
        height: Math.round(width * 0.66),
        title: `Markov's bound against the tail of the ${law.name} law`,
        desc: `The exact probability P(X ≥ a) for the ${law.name} law (solid) against Markov's bound E[X]/a (dashed), for a from 0 to ${rMax} times the mean.`,
        series: [],
        curves: [
          { points: curveOf((r) => law.upper(r * law.mean), [0.001, rMax], 400) },
          { points: curveOf((r) => Math.min(1, 1 / r), [1, rMax]), dash: '6 4', label: 'E[X]/a' },
        ],
        xDomain: [0, rMax],
        yDomain: [0, 1.05],
        xLabel: 'a / E[X]',
        yLabel: '',
      }),
    })),
    2,
  );
}

/** Table 9: exact two-sided tails at a few k against Chebyshev's and the normal values. */
export function renderChebyshevTable(rows, ks) {
  const head = [th('Law'), th('Type'), ...ks.map((k) => th(`${tex(`k = ${k}`)}`, 'is-number'))];
  const body = rows.map(
    (r) => `<tr${r.total ? ' class="data-table__total"' : ''}><th scope="row" class="is-nowrap">${r.name}</th><td>${r.kind}</td>${ks.map((k) => td(prob(r.tail(k)))).join('')}</tr>`,
  );
  return table('', head, body);
}

/** Table 8: exact upper tails at a few multiples of the mean against Markov's bound. */
export function renderMarkovTable(rows, ratios) {
  const head = [th('Law'), th('Type'), ...ratios.map((r) => th(`${tex(`a = ${r}\\,\\mu`)}`, 'is-number'))];
  const body = rows.map(
    (r) => `<tr${r.total ? ' class="data-table__total"' : ''}><th scope="row" class="is-nowrap">${r.name}</th><td>${r.kind}</td>${ratios.map((q) => td(prob(r.tail(q)))).join('')}</tr>`,
  );
  return table('', head, body);
}

/** Table 10: the inequalities applied to the simulated values of exercise 1. */
export function renderEmpiricalTable(rows) {
  const head = [
    th('Sample'),
    th('Size', 'is-number'),
    th(`Share beyond ${tex('2s')}`, 'is-number'),
    th(`Share beyond ${tex('3s')}`, 'is-number'),
    th(`Share ${tex('\\ge 2\\bar{x}')}`, 'is-number'),
    th(`Share ${tex('\\ge 4\\bar{x}')}`, 'is-number'),
  ];
  const body = rows.map(
    (r) => `<tr><th scope="row" class="is-nowrap">${r.name}</th>${td(int(r.n))}${td(fmt(r.k2, 4))}${td(fmt(r.k3, 4))}${td(fmt(r.a2, 4))}${td(fmt(r.a4, 4))}</tr>`,
  );
  body.push(`<tr class="data-table__total"><th scope="row">Bound</th>${td('')}${td(fmt(1 / 4, 4))}${td(fmt(1 / 9, 4))}${td(fmt(1 / 2, 4))}${td(fmt(1 / 4, 4))}</tr>`);
  return table('', head, body);
}
