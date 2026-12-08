/**
 * Least-squares polynomials and the coefficient of determination (homework 9,
 * exercise 2): the regression parabola y = a + b x + c x², set against the
 * regression line of homework 8.
 *
 * The design matrix [1, u, u²] is built on the standardised regressor
 * u = (x − x̄)/s_x and solved by modified Gram–Schmidt with one pass of
 * reorthogonalisation. On raw heights in inches the columns x and x² have a
 * correlation above 0.999 and the normal equations lose about ten digits;
 * on u they are nearly orthogonal. The coefficients are then carried back to
 * the original variable.
 */

import { createRandom } from './random.js';
import { boxMuller } from './normal.js';
import { regularizedBeta } from './sampling-study.js';

const dot = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i += 1) s += a[i] * b[i];
  return s;
};

/** A column is dependent on the earlier ones when orthogonalisation leaves less than this share of its norm. */
const RANK_TOLERANCE = 1e-10;

/**
 * The least-squares solution of y ≈ Σ θ_j columns[j] by modified Gram–Schmidt (QR) with
 * reorthogonalisation. rank < columns.length when a column is a combination of the earlier ones;
 * the coefficients are then not identifiable and are returned as null.
 * @param {ArrayLike<number>[]} columns
 * @param {ArrayLike<number>} ys
 */
export function leastSquaresColumns(columns, ys) {
  const n = ys.length;
  const k = columns.length;
  const Q = [];
  const R = Array.from({ length: k }, () => new Array(k).fill(0));
  let rank = 0;
  for (let j = 0; j < k; j += 1) {
    const v = Float64Array.from(columns[j]);
    if (v.length !== n) throw new RangeError('every column needs one value per observation');
    const norm0 = Math.sqrt(dot(v, v));
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < Q.length; i += 1) {
        const c = dot(Q[i], v);
        R[i][j] += c;
        for (let t = 0; t < n; t += 1) v[t] -= c * Q[i][t];
      }
    }
    const norm = Math.sqrt(dot(v, v));
    if (!(norm0 > 0) || norm <= RANK_TOLERANCE * norm0) {
      return { rank, identifiable: false, coef: null, fitted: null, residuals: null, sse: Number.NaN };
    }
    for (let t = 0; t < n; t += 1) v[t] /= norm;
    R[j][j] = norm;
    Q.push(v);
    rank += 1;
  }
  const qty = Q.map((q) => dot(q, ys));
  const coef = new Array(k).fill(0);
  for (let j = k - 1; j >= 0; j -= 1) {
    let s = qty[j];
    for (let i = j + 1; i < k; i += 1) s -= R[j][i] * coef[i];
    coef[j] = s / R[j][j];
  }
  const fitted = new Float64Array(n);
  for (let j = 0; j < k; j += 1) for (let t = 0; t < n; t += 1) fitted[t] += qty[j] * Q[j][t];
  const residuals = Float64Array.from(ys, (y, t) => y - fitted[t]);
  return { rank, identifiable: true, coef, fitted, residuals, sse: dot(residuals, residuals) };
}

/** The centred sum of squares Σ (y_i − ȳ)². */
export function totalSumOfSquares(ys) {
  let m = 0;
  for (const y of ys) m += y;
  m /= ys.length;
  let s = 0;
  for (const y of ys) s += (y - m) ** 2;
  return s;
}

/** Pearson's correlation of two samples (two passes). */
export function correlation(xs, ys) {
  const n = xs.length;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i += 1) {
    mx += xs[i];
    my += ys[i];
  }
  mx /= n;
  my /= n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i += 1) {
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
    sxy += (xs[i] - mx) * (ys[i] - my);
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : Number.NaN;
}

/**
 * The least-squares polynomial of the given degree (1 or 2 on this page), with its coefficients on
 * the original scale in ascending order (a, b[, c]), its fitted values and residuals, the sums of
 * squares, R² = 1 − SSE/SST and the adjusted R² = 1 − (SSE/(n − p − 1)) / (SST/(n − 1)).
 */
export function polynomialFit(xs, ys, degree) {
  const n = xs.length;
  if (n !== ys.length) throw new RangeError('the two variables need the same number of observations');
  if (!(degree >= 1 && degree <= 2 && Number.isInteger(degree))) throw new RangeError('the degree must be 1 or 2');
  if (n < degree + 2) throw new RangeError(`at least ${degree + 2} pairs are needed`);
  let mean = 0;
  for (const x of xs) mean += x;
  mean /= n;
  let ss = 0;
  for (const x of xs) ss += (x - mean) ** 2;
  const scale = Math.sqrt(ss / n);
  if (!(scale > 0)) throw new RangeError('the regressor is constant');
  const u = Float64Array.from(xs, (x) => (x - mean) / scale);
  const columns = [new Float64Array(n).fill(1), u];
  if (degree === 2) columns.push(Float64Array.from(u, (v) => v * v));
  const fit = leastSquaresColumns(columns, ys);
  const sst = totalSumOfSquares(ys);
  const base = { degree, n, mean, scale, sst, identifiable: fit.identifiable };
  if (!fit.identifiable) return { ...base, coef: null, centred: null, fitted: null, residuals: null, sse: Number.NaN, r2: Number.NaN, adjR2: Number.NaN };
  const [alpha, beta, gamma = 0] = fit.coef;
  // y = α + β u + γ u² with u = (x − m)/s, expanded in powers of x.
  const c = gamma / (scale * scale);
  const b = beta / scale - (2 * gamma * mean) / (scale * scale);
  const a = alpha - (beta * mean) / scale + (gamma * mean * mean) / (scale * scale);
  const coef = degree === 2 ? [a, b, c] : [a, b];
  const r2 = 1 - fit.sse / sst;
  return {
    ...base,
    coef,
    centred: degree === 2 ? [alpha, beta, gamma] : [alpha, beta],
    fitted: fit.fitted,
    residuals: fit.residuals,
    sse: fit.sse,
    ssr: sst - fit.sse,
    r2,
    adjR2: 1 - (fit.sse / (n - degree - 1)) / (sst / (n - 1)),
  };
}

/** The value of a polynomial with ascending coefficients at x (Horner). */
export function evaluatePolynomial(coef, x) {
  let v = 0;
  for (let j = coef.length - 1; j >= 0; j -= 1) v = v * x + coef[j];
  return v;
}

/**
 * The line against the parabola on one sample: r and r² = R² of the line, R² of the parabola, the
 * squared correlations of y with the fitted parabola and with x², the squared partial correlation of
 * y and x² given x (the correlation of the residuals of the line with the residuals of x² regressed on
 * 1 and x), and the F test of c = 0 with 1 and n − 3 degrees of freedom. When x takes fewer than three
 * distinct values the parabola is not identifiable and only the line is reported.
 */
export function compareLinearQuadratic(xs, ys) {
  const n = xs.length;
  const linear = polynomialFit(xs, ys, 1);
  const quadratic = polynomialFit(xs, ys, 2);
  const r = correlation(xs, ys);
  const x2 = Float64Array.from(xs, (x) => x * x);
  const base = { n, r, r2: r * r, linear, quadratic, rX2: correlation(x2, ys), identifiable: quadratic.identifiable };
  if (!quadratic.identifiable) {
    return { ...base, rFitted: Number.NaN, partial: Number.NaN, increment: Number.NaN, f: Number.NaN, p: Number.NaN };
  }
  // Residuals of x² on (1, x), computed on the standardised regressor: x² and u² span the same space with 1 and u.
  const u = Float64Array.from(xs, (x) => (x - linear.mean) / linear.scale);
  const z = leastSquaresColumns([new Float64Array(n).fill(1), u], Float64Array.from(u, (v) => v * v)).residuals;
  const e = linear.residuals;
  const partial = dot(e, z) ** 2 / (dot(e, e) * dot(z, z));
  const df = n - 3;
  const exact = quadratic.sse <= 1e-24 * quadratic.sst;
  const f = exact ? Number.POSITIVE_INFINITY : (linear.sse - quadratic.sse) / (quadratic.sse / df);
  const p = exact ? 0 : regularizedBeta(df / (df + f), df / 2, 0.5);
  return {
    ...base,
    rFitted: correlation(ys, quadratic.fitted),
    partial,
    increment: quadratic.r2 - linear.r2,
    f,
    p,
  };
}

/**
 * The excess of the parabola over the line when the true regression is a straight line: for bivariate
 * normal pairs with correlation ρ, the share of the unexplained variation that the parabola takes,
 * (R²_q − R²_l)/(1 − R²_l), is the squared partial correlation of y and x² given x, a Beta(1/2, (n − 3)/2)
 * variable of mean 1/(n − 2); the F test of c = 0 rejects at level 0.05 with probability 0.05.
 */
export function quadraticNullStudy({ ns, rho, replicates, seed }) {
  const c = Math.sqrt(1 - rho * rho);
  return ns.map((n, k) => {
    const { uniform } = createRandom((seed + k * 1_000_003) >>> 0);
    let share = 0;
    let increment = 0;
    let rejected = 0;
    const xs = new Float64Array(n);
    const ys = new Float64Array(n);
    for (let t = 0; t < replicates; t += 1) {
      const z = boxMuller(uniform, 2 * n);
      for (let i = 0; i < n; i += 1) {
        xs[i] = z[2 * i];
        ys[i] = rho * z[2 * i] + c * z[2 * i + 1];
      }
      const cmp = compareLinearQuadratic(xs, ys);
      share += cmp.partial;
      increment += cmp.increment;
      if (cmp.p < 0.05) rejected += 1;
    }
    return { n, meanShare: share / replicates, theory: 1 / (n - 2), meanIncrement: increment / replicates, rejected: rejected / replicates };
  });
}
