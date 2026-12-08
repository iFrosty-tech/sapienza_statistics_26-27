import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareLinearQuadratic,
  correlation,
  evaluatePolynomial,
  leastSquaresColumns,
  polynomialFit,
  quadraticNullStudy,
} from '../src/lib/polynomial-regression.js';
import { leastSquares } from '../src/lib/regression.js';
import { ANSCOMBE } from '../src/data/anscombe.js';
import { GALTON } from '../src/data/galton.js';
import { expandCounts } from '../src/lib/regression.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

test('an exact parabola is recovered with R² = 1, also on a large offset', () => {
  const xs = [1, 2, 3, 4, 5, 6].map((x) => x + 1000);
  const ys = xs.map((x) => 3 - 2 * x + 0.5 * x * x);
  const fit = polynomialFit(xs, ys, 2);
  close(fit.coef[2], 0.5, 1e-9);
  close(fit.coef[1], -2, 1e-5);
  close(fit.r2, 1, 1e-12);
  // Raw coefficients on an offset regressor cancel: the value is good to about ten significant digits.
  close(evaluatePolynomial(fit.coef, 1003), 3 - 2 * 1003 + 0.5 * 1003 * 1003, 1e-2);
});

test('the degree-1 fit is the regression line of homework 8', () => {
  const s = ANSCOMBE[0];
  const fit = polynomialFit(s.x, s.y, 1);
  const line = leastSquares(s.x, s.y);
  close(fit.coef[0], line.a, 1e-12);
  close(fit.coef[1], line.b, 1e-12);
  close(fit.r2, correlation(s.x, s.y) ** 2, 1e-12);
});

test('the least-squares residuals are orthogonal to 1, x and x² (the normal equations)', () => {
  const s = ANSCOMBE[2];
  const fit = polynomialFit(s.x, s.y, 2);
  const sums = [0, 0, 0];
  fit.residuals.forEach((e, i) => {
    sums[0] += e;
    sums[1] += e * s.x[i];
    sums[2] += e * s.x[i] * s.x[i];
  });
  sums.forEach((v) => close(v, 0, 1e-8));
  close(fit.sse + fit.ssr, fit.sst, 1e-10);
});

test('R² of the parabola is the squared correlation of y with its fitted values, and never below r²', () => {
  for (const s of ANSCOMBE.slice(0, 3)) {
    const c = compareLinearQuadratic(s.x, s.y);
    close(c.quadratic.r2, c.rFitted ** 2, 1e-12);
    assert.ok(c.quadratic.r2 >= c.r2 - 1e-12);
    // R²_q = r² + (1 − r²) · (squared partial correlation of y and x² given x).
    close(c.quadratic.r2, c.r2 + (1 - c.r2) * c.partial, 1e-12);
    // F = (n − 3) · partial / (1 − partial).
    close(c.f, ((c.n - 3) * c.partial) / (1 - c.partial), 1e-6 * c.f);
  }
});

test('R² of the parabola equals r² when the residuals of the line are orthogonal to x²', () => {
  // y is a line plus a residual orthogonal to 1, x and x² (a cubic-shaped contrast).
  const xs = [-2, -1, 0, 1, 2];
  const contrast = [-1, 2, 0, -2, 1];
  const ys = xs.map((x, i) => 1 + 0.5 * x + contrast[i]);
  const c = compareLinearQuadratic(xs, ys);
  close(c.quadratic.coef[2], 0, 1e-12);
  close(c.quadratic.r2, c.r2, 1e-12);
  close(c.partial, 0, 1e-12);
});

test('a regressor with two distinct values makes the parabola not identifiable', () => {
  const c = compareLinearQuadratic(ANSCOMBE[3].x, ANSCOMBE[3].y);
  assert.equal(c.identifiable, false);
  assert.equal(c.quadratic.coef, null);
  close(c.linear.r2, c.r2, 1e-12);
  assert.equal(leastSquaresColumns([[1, 1, 1], [2, 2, 2]], [1, 2, 3]).identifiable, false);
});

test('Y = X² on a symmetric design: r = 0, R² of the parabola = 1 = r²(y, x²)', () => {
  const xs = [-2, -1, 0, 1, 2];
  const ys = xs.map((x) => x * x);
  const c = compareLinearQuadratic(xs, ys);
  close(c.r, 0, 1e-12);
  close(c.quadratic.r2, 1, 1e-12);
  close(c.rX2 ** 2, 1, 1e-12);
  assert.equal(c.p, 0);
});

test("Galton's heights: the parabola adds less than half a point of R²", () => {
  const g = expandCounts(GALTON.parent, GALTON.child, GALTON.counts);
  const c = compareLinearQuadratic(g.xs, g.ys);
  close(c.r2, 0.2104629, 1e-6);
  assert.ok(c.increment > 0 && c.increment < 0.005);
  assert.ok(c.p > 0 && c.p < 1);
});

test('under a linear truth the parabola takes on average 1/(n − 2) of the unexplained variation', () => {
  const rows = quadraticNullStudy({ ns: [12, 40], rho: 0.5, replicates: 3000, seed: 7 });
  for (const r of rows) {
    close(r.meanShare, r.theory, 0.15 * r.theory);
    close(r.rejected, 0.05, 0.015);
  }
});

test('invalid inputs are refused', () => {
  assert.throws(() => polynomialFit([1, 2, 3], [1, 2], 1), RangeError);
  assert.throws(() => polynomialFit([1, 2, 3, 4], [1, 2, 3, 4], 3), RangeError);
  assert.throws(() => polynomialFit([1, 1, 1, 1], [1, 2, 3, 4], 2), RangeError);
});
