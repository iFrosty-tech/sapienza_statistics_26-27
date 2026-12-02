/**
 * Correlation and simple linear regression (homework 8): the moments of a
 * bivariate sample, the two least-squares regression lines, the identity
 * r² = b_{y|x} · b_{x|y}, the moments of a discrete joint law, and the
 * sampling spread of r under independence.
 *
 * Sums of squares and products are taken about the means (two passes), which
 * keeps them accurate when the means are large against the spread, as with
 * heights in inches (homework 4.1).
 */

import { createRandom } from './random.js';
import { boxMuller } from './normal.js';

/**
 * Means, centred sums of squares and products, the descriptive variances and
 * covariance (divisor n) and Pearson's r of a paired sample.
 * @param {ArrayLike<number>} xs
 * @param {ArrayLike<number>} ys
 */
export function bivariateMoments(xs, ys) {
  const n = xs.length;
  if (n !== ys.length) throw new RangeError('the two variables need the same number of observations');
  if (n < 2) throw new RangeError('at least two pairs are needed');
  let meanX = 0;
  let meanY = 0;
  for (let i = 0; i < n; i += 1) {
    meanX += xs[i];
    meanY += ys[i];
  }
  meanX /= n;
  meanY /= n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  const r = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : Number.NaN;
  return {
    n,
    meanX,
    meanY,
    sxx,
    syy,
    sxy,
    varX: sxx / n,
    varY: syy / n,
    cov: sxy / n,
    sdX: Math.sqrt(sxx / n),
    sdY: Math.sqrt(syy / n),
    r,
  };
}

/** The sum of squared residuals of the line y = a + b x. */
export function sumOfSquaredResiduals(xs, ys, a, b) {
  let s = 0;
  for (let i = 0; i < xs.length; i += 1) {
    const e = ys[i] - a - b * xs[i];
    s += e * e;
  }
  return s;
}

/**
 * The least-squares line y = a + b x: b = S_xy / S_xx, a = ȳ − b x̄, the
 * solution of the normal equations.
 */
export function leastSquares(xs, ys) {
  const m = bivariateMoments(xs, ys);
  if (!(m.sxx > 0)) throw new RangeError('the regressor is constant: the slope is not defined');
  const b = m.sxy / m.sxx;
  return { a: m.meanY - b * m.meanX, b };
}

/**
 * Both regression lines of a sample: y on x, y = a + b x, and x on y,
 * x = a' + b' y. Their slopes multiply to r², so r is their geometric mean
 * with the sign of the covariance. Also returns the decomposition
 * SST = SSR + SSE of the regression of y on x.
 */
export function regressionLines(xs, ys) {
  const moments = bivariateMoments(xs, ys);
  const yOnX = leastSquares(xs, ys);
  const xOnY = leastSquares(ys, xs);
  const product = yOnX.b * xOnY.b;
  const geometricMean = Math.sign(moments.sxy) * Math.sqrt(product);
  const sst = moments.syy;
  const sse = sumOfSquaredResiduals(xs, ys, yOnX.a, yOnX.b);
  return {
    moments,
    yOnX,
    xOnY,
    r: moments.r,
    product,
    geometricMean,
    sst,
    sse,
    ssr: yOnX.b * moments.sxy,
    r2: moments.r * moments.r,
  };
}

/**
 * Expands a cross-classification into pairs: counts[i][j] pairs (rowValues[i], colValues[j]).
 * @returns {{ xs: number[], ys: number[] }}
 */
export function expandCounts(rowValues, colValues, counts) {
  const xs = [];
  const ys = [];
  counts.forEach((row, i) =>
    row.forEach((c, j) => {
      for (let k = 0; k < c; k += 1) {
        xs.push(rowValues[i]);
        ys.push(colValues[j]);
      }
    }),
  );
  return { xs, ys };
}

/** The joint law of two independent variables: p(x_i, y_j) = p_X(x_i) p_Y(y_j). */
export function productLaw(px, py) {
  return px.map((p) => py.map((q) => p * q));
}

/**
 * Moments of a discrete joint law given as a table pmf[i][j] = P(X = xValues[i], Y = yValues[j]):
 * the marginals, E[X], E[Y], E[XY], the covariance and the correlation.
 */
export function jointMoments(xValues, yValues, pmf) {
  const total = pmf.flat().reduce((s, p) => s + p, 0);
  if (Math.abs(total - 1) > 1e-12 || pmf.flat().some((p) => p < 0)) throw new RangeError('the joint law must be non-negative and sum to one');
  const px = pmf.map((row) => row.reduce((s, p) => s + p, 0));
  const py = yValues.map((_, j) => pmf.reduce((s, row) => s + row[j], 0));
  const ex = xValues.reduce((s, x, i) => s + x * px[i], 0);
  const ey = yValues.reduce((s, y, j) => s + y * py[j], 0);
  let exy = 0;
  pmf.forEach((row, i) => row.forEach((p, j) => (exy += xValues[i] * yValues[j] * p)));
  const varX = xValues.reduce((s, x, i) => s + (x - ex) ** 2 * px[i], 0);
  const varY = yValues.reduce((s, y, j) => s + (y - ey) ** 2 * py[j], 0);
  const cov = exy - ex * ey;
  return { px, py, ex, ey, exy, cov, varX, varY, rho: cov / Math.sqrt(varX * varY) };
}

/**
 * n pairs from a bivariate normal law with standard margins and correlation rho:
 * X = Z₁, Y = ρ Z₁ + √(1 − ρ²) Z₂.
 */
export function correlatedNormalSample({ n, rho, seed }) {
  const z = boxMuller(createRandom(seed).uniform, 2 * n);
  const c = Math.sqrt(1 - rho * rho);
  const xs = new Array(n);
  const ys = new Array(n);
  for (let i = 0; i < n; i += 1) {
    xs[i] = z[2 * i];
    ys[i] = rho * z[2 * i] + c * z[2 * i + 1];
  }
  return { xs, ys };
}

/**
 * The sampling law of r when X and Y are independent standard normal
 * variables: for each n, the mean and standard deviation of r over the
 * replicates, against the exact value 1/√(n − 1) of its standard deviation.
 */
export function nullCorrelationStudy({ ns, replicates, seed }) {
  return ns.map((n, k) => {
    const rs = new Float64Array(replicates);
    for (let t = 0; t < replicates; t += 1) {
      const { xs, ys } = correlatedNormalSample({ n, rho: 0, seed: (seed + k * 1_000_003 + t * 7919) >>> 0 });
      rs[t] = bivariateMoments(xs, ys).r;
    }
    let mean = 0;
    for (const r of rs) mean += r;
    mean /= replicates;
    let ss = 0;
    let beyond = 0;
    const cut = 1.959963984540054 / Math.sqrt(n - 1);
    for (const r of rs) {
      ss += (r - mean) ** 2;
      if (Math.abs(r) > cut) beyond += 1;
    }
    return { n, mean, sd: Math.sqrt(ss / (replicates - 1)), theory: 1 / Math.sqrt(n - 1), beyond: beyond / replicates };
  });
}

/**
 * Clips the segment (x1, y1)–(x2, y2) to the rectangle [x0, x1] × [y0, y1]
 * (Liang–Barsky); null when it misses the rectangle.
 */
export function clipSegment(seg, box) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  let t0 = 0;
  let t1 = 1;
  const edges = [
    [-dx, seg.x1 - box.x0],
    [dx, box.x1 - seg.x1],
    [-dy, seg.y1 - box.y0],
    [dy, box.y1 - seg.y1],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  return { x1: seg.x1 + t0 * dx, y1: seg.y1 + t0 * dy, x2: seg.x1 + t1 * dx, y2: seg.y1 + t1 * dy };
}
