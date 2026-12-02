import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bivariateMoments,
  clipSegment,
  correlatedNormalSample,
  expandCounts,
  jointMoments,
  leastSquares,
  nullCorrelationStudy,
  productLaw,
  regressionLines,
  sumOfSquaredResiduals,
} from '../src/lib/regression.js';
import { ANSCOMBE } from '../src/data/anscombe.js';
import { GALTON } from '../src/data/galton.js';
import { pearson } from '../src/lib/stats.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

test('the moments of a small sample are the textbook values', () => {
  const m = bivariateMoments([1, 2, 3, 4], [2, 4, 5, 9]);
  close(m.meanX, 2.5);
  close(m.meanY, 5);
  close(m.sxx, 5);
  close(m.syy, 26);
  close(m.sxy, 11);
  close(m.cov, 11 / 4);
  close(m.r, 11 / Math.sqrt(5 * 26));
  close(m.r, pearson([1, 2, 3, 4], [2, 4, 5, 9]));
});

test('the least-squares line solves the normal equations and no other line has a smaller sum of squares', () => {
  const xs = [1, 2, 3, 4];
  const ys = [2, 4, 5, 9];
  const { a, b } = leastSquares(xs, ys);
  close(b, 11 / 5);
  close(a, 5 - (11 / 5) * 2.5);
  // Normal equations: residuals sum to zero and are orthogonal to x.
  const e = xs.map((x, i) => ys[i] - a - b * x);
  close(e.reduce((s, v) => s + v, 0), 0, 1e-12);
  close(e.reduce((s, v, i) => s + v * xs[i], 0), 0, 1e-12);
  const best = sumOfSquaredResiduals(xs, ys, a, b);
  for (const [da, db] of [[0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01], [0.1, -0.05]]) {
    assert.ok(sumOfSquaredResiduals(xs, ys, a + da, b + db) > best);
  }
});

test('a constant regressor has no least-squares slope', () => {
  assert.throws(() => leastSquares([3, 3, 3], [1, 2, 3]), RangeError);
});

test('the two regression lines pass through the means and r is the signed geometric mean of their slopes', () => {
  const xs = [1, 2, 3, 4, 5, 6];
  const ys = [9, 7, 8, 4, 3, 1];
  const L = regressionLines(xs, ys);
  close(L.yOnX.a + L.yOnX.b * L.moments.meanX, L.moments.meanY);
  close(L.xOnY.a + L.xOnY.b * L.moments.meanY, L.moments.meanX);
  close(L.product, L.r * L.r);
  close(L.geometricMean, L.r);
  assert.ok(L.r < 0 && L.geometricMean < 0);
  // Decomposition of the total sum of squares.
  close(L.sst, L.ssr + L.sse, 1e-9);
  close(L.ssr / L.sst, L.r * L.r);
});

test('the Galton table has 928 children and the classical regression of child on mid-parent height', () => {
  const { xs, ys } = expandCounts(GALTON.parent, GALTON.child, GALTON.counts);
  assert.equal(xs.length, 928);
  const L = regressionLines(xs, ys);
  close(L.moments.meanX, 68.30819, 1e-4);
  close(L.moments.meanY, 68.08847, 1e-4);
  close(L.r, 0.4587624, 1e-6);
  close(L.yOnX.b, 0.6462906, 1e-6);
  close(L.yOnX.a, 23.94153, 1e-4);
  close(L.geometricMean, L.r, 1e-12);
});

test('the four Anscombe data sets share their means, slope, intercept and correlation', () => {
  for (const set of ANSCOMBE) {
    assert.equal(set.x.length, 11);
    const L = regressionLines(set.x, set.y);
    close(L.moments.meanX, 9, 1e-12);
    close(L.moments.meanY, 7.5, 0.01);
    close(L.yOnX.b, 0.5, 0.001);
    close(L.yOnX.a, 3, 0.01);
    close(L.r, 0.816, 0.001);
  }
});

test('a product law has zero covariance, and Y = X² on {−1, 0, 1} is uncorrelated yet dependent', () => {
  const px = [0.2, 0.5, 0.3];
  const py = [0.6, 0.4];
  const ind = jointMoments([1, 2, 5], [0, 3], productLaw(px, py));
  close(ind.cov, 0, 1e-15);
  close(ind.exy, ind.ex * ind.ey, 1e-15);

  // X uniform on {−1, 0, 1}, Y = X²: rows are X, columns are Y ∈ {0, 1}.
  const joint = [[0, 1 / 3], [1 / 3, 0], [0, 1 / 3]];
  const dep = jointMoments([-1, 0, 1], [0, 1], joint);
  close(dep.cov, 0, 1e-15);
  close(dep.rho, 0, 1e-15);
  close(dep.px[1] * dep.py[0], 1 / 9);
  assert.ok(Math.abs(joint[1][0] - dep.px[1] * dep.py[0]) > 0.2);
});

test('a joint law that does not sum to one is an error', () => {
  assert.throws(() => jointMoments([0, 1], [0, 1], [[0.5, 0.5], [0.5, 0.5]]), RangeError);
});

test('the sample correlation of independent normal pairs is centred at 0 with spread 1/√(n − 1)', () => {
  const rows = nullCorrelationStudy({ ns: [10, 100], replicates: 4000, seed: 7 });
  for (const row of rows) {
    close(row.mean, 0, 4 / Math.sqrt(row.n * 4000));
    close(row.sd * Math.sqrt(row.n - 1), 1, 0.05);
  }
  assert.deepEqual(nullCorrelationStudy({ ns: [10], replicates: 50, seed: 3 }), nullCorrelationStudy({ ns: [10], replicates: 50, seed: 3 }));
});

test('a correlated normal sample has a sample correlation close to the target', () => {
  const { xs, ys } = correlatedNormalSample({ n: 20000, rho: -0.6, seed: 11 });
  close(pearson(xs, ys), -0.6, 0.02);
});

test('a segment is clipped to the plot rectangle, or dropped when it misses it', () => {
  const box = { x0: 0, x1: 10, y0: 0, y1: 10 };
  assert.deepEqual(clipSegment({ x1: -5, y1: -5, x2: 15, y2: 15 }, box), { x1: 0, y1: 0, x2: 10, y2: 10 });
  const s = clipSegment({ x1: -10, y1: 5, x2: 20, y2: 5 }, box);
  assert.deepEqual(s, { x1: 0, y1: 5, x2: 10, y2: 5 });
  assert.equal(clipSegment({ x1: -5, y1: 20, x2: 15, y2: 20 }, box), null);
});
