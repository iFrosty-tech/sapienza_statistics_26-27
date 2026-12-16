import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  eulerMoments,
  eulerOuStationaryVariance,
  eulerPath,
  gbmBarrierProbability,
  gbmExactPath,
  gbmLaw,
  incrementSource,
  ouExactPath,
  ouHalfLife,
  ouLaw,
  quantile,
  reversionRate,
  simulateEnsemble,
  timeAverageMean,
  timeAverageVariance,
} from '../src/lib/diffusions.js';
import { createRandom } from '../src/lib/random.js';
import { sampleMoments } from '../src/lib/poisson.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
const GBM = { y0: 100, mu: 0.08, sigma: 0.3 };
const OU = { y0: 100, theta: 2, m: 100, sigma: 30 };

/** Every sequence of K Rademacher steps ±√Δ, each of probability 2^−K. */
function* rademacherSequences(K, dt) {
  const r = Math.sqrt(dt);
  for (let mask = 0; mask < 2 ** K; mask += 1) yield Array.from({ length: K }, (_, i) => ((mask >> i) & 1 ? r : -r));
}

test('the Brownian model of the Euler scheme is the rescaled random walk of homework 3', () => {
  const dW = [0.1, -0.1, -0.1, 0.1, 0.1];
  const path = eulerPath('brownian', { y0: 0 }, dW, 0.01);
  assert.deepEqual(Array.from(path, (v) => +v.toFixed(12)), [0, 0.1, 0, -0.1, 0, 0.1]);
});

test('the exact moments of the Euler scheme agree with an enumeration of every Rademacher path', () => {
  const K = 8;
  const dt = 0.25;
  for (const [model, params] of [
    ['gbm', GBM],
    ['ou', { y0: 60, theta: 1.5, m: 100, sigma: 20 }],
  ]) {
    let s1 = 0;
    let s2 = 0;
    for (const dW of rademacherSequences(K, dt)) {
      const y = eulerPath(model, params, dW, dt)[K];
      s1 += y;
      s2 += y * y;
    }
    const mean = s1 / 2 ** K;
    const variance = s2 / 2 ** K - mean * mean;
    const exact = eulerMoments(model, params, dt, K);
    close(mean, exact.mean, 1e-9);
    close(variance, exact.variance, 1e-7);
  }
});

test('the moments of the Euler scheme converge to those of the diffusion as the step shrinks', () => {
  const T = 5;
  const gLaw = gbmLaw(GBM, T);
  const oLaw = ouLaw({ ...OU, y0: 40 }, T);
  let gError = Infinity;
  let oError = Infinity;
  for (const steps of [1, 10, 100, 1000, 10000]) {
    const dt = 1 / steps;
    const g = eulerMoments('gbm', GBM, dt, T * steps);
    const o = eulerMoments('ou', { ...OU, y0: 40 }, dt, T * steps);
    const ge = Math.abs(g.variance - gLaw.variance) / gLaw.variance;
    const oe = Math.abs(o.mean - oLaw.mean) + Math.abs(o.variance - oLaw.variance) / oLaw.variance;
    assert.ok(ge < gError && oe < oError, `the error does not fall at ${steps} steps per unit`);
    gError = ge;
    oError = oe;
  }
  assert.ok(gError < 1e-3 && oError < 1e-3);
});

test('the Euler scheme of the OU process has a stationary variance only for θΔ < 2', () => {
  close(eulerOuStationaryVariance(OU, 0.5), 900 / (2 * 1), 1e-12);
  close(eulerOuStationaryVariance(OU, 1e-6), 900 / 4, 1e-3);
  assert.equal(eulerOuStationaryVariance(OU, 1), Infinity);
  assert.equal(eulerOuStationaryVariance(OU, 1.5), Infinity);
  close(eulerMoments('ou', OU, 0.1, 2000).variance, eulerOuStationaryVariance(OU, 0.1), 1e-9);
});

test('the exact GBM path is S0 exp((μ − σ²/2)t + σW) on the same Brownian path', () => {
  const dW = [0.2, -0.1, 0.3];
  const path = gbmExactPath(GBM, dW, 0.04);
  close(path[3], 100 * Math.exp((0.08 - 0.045) * 0.12 + 0.3 * 0.4), 1e-10);
  // Along the same path the Euler scheme stays close to the exact solution for a small step.
  const { uniform } = createRandom(5);
  const next = incrementSource('gaussian', uniform, 1e-4);
  const many = Array.from({ length: 10000 }, next);
  const exact = gbmExactPath(GBM, many, 1e-4);
  const euler = eulerPath('gbm', GBM, many, 1e-4);
  assert.ok(Math.abs(euler.at(-1) / exact.at(-1) - 1) < 0.01);
});

test('the GBM law is log-normal with the stated mean, variance and median', () => {
  const law = gbmLaw(GBM, 2);
  close(law.mean, 100 * Math.exp(0.16), 1e-10);
  close(law.variance, 100 ** 2 * Math.exp(0.32) * (Math.exp(0.18) - 1), 1e-8);
  close(law.median, 100 * Math.exp(0.035 * 2), 1e-10);
  close(law.mean, Math.exp(law.logMean + law.logSd ** 2 / 2), 1e-10);
  for (const p of [0.05, 0.5, 0.9]) close(law.cdf(law.quantile(p)), p, 1e-6);
  assert.equal(law.cdf(0), 0);
});

test('the OU law approaches its stationary law at rate θ', () => {
  const start = { ...OU, y0: 160 };
  const law = ouLaw(start, ouHalfLife(2));
  close(law.mean, 130, 1e-10);
  close(ouLaw(start, Infinity).variance, 900 / 4, 1e-12);
  close(ouLaw(start, 0).variance, 0, 1e-12);
  close(law.cdf(law.quantile(0.3)), 0.3, 1e-6);
});

test('the exact OU autoregression reproduces the law of X_t with Gaussian increments', () => {
  const { uniform } = createRandom(9);
  const dt = 0.05;
  const next = incrementSource('gaussian', uniform, dt);
  const params = { ...OU, y0: 160 };
  const ends = Array.from({ length: 20000 }, () => ouExactPath(params, Array.from({ length: 10 }, next), dt)[10]);
  const m = sampleMoments(ends);
  const law = ouLaw(params, 0.5);
  close(m.mean, law.mean, 0.25);
  close(m.variance, law.variance, 0.03 * law.variance);
});

test('the increment sources give ±√Δ steps or Gaussian steps of variance Δ', () => {
  const { uniform } = createRandom(1);
  const steps = Array.from({ length: 1000 }, incrementSource('rademacher', uniform, 0.04));
  assert.ok(steps.every((s) => s === 0.2 || s === -0.2));
  const gauss = Array.from({ length: 40000 }, incrementSource('gaussian', createRandom(2).uniform, 0.04));
  const m = sampleMoments(gauss);
  close(m.mean, 0, 0.005);
  close(m.variance, 0.04, 0.002);
  assert.throws(() => incrementSource('cauchy', uniform, 0.1), RangeError);
});

test('an ensemble shares one noise path among the four processes and is reproducible', () => {
  const options = { paths: 200, horizon: 2, stepsPerUnit: 50, seed: 4, noise: 'rademacher', gbm: GBM, ou: OU, recordTimes: [0, 1, 2], keep: 2 };
  const a = simulateEnsemble(options);
  const b = simulateEnsemble(options);
  assert.deepEqual(a.gbmEuler.at[2], b.gbmEuler.at[2]);
  assert.equal(a.shown.length, 2);
  const shown = a.shown[0];
  const dW = Array.from({ length: 100 }, (_, k) => shown.w[k + 1] - shown.w[k]);
  const euler = eulerPath('gbm', GBM, dW, 0.02);
  close(euler.at(-1), shown.gbmEuler.at(-1), 1e-8);
  close(gbmExactPath(GBM, dW, 0.02).at(-1), shown.gbmExact.at(-1), 1e-8);
  close(ouExactPath(OU, dW, 0.02).at(-1), shown.ouExact.at(-1), 1e-8);
  close(a.gbmEuler.at[0][17], 100, 0);
  close(a.ouExact.at[2][0], shown.ouExact.at(-1), 1e-12);
  assert.throws(() => simulateEnsemble({ ...options, recordTimes: [0.013] }), RangeError);
});

test('the autoregressive slope separates mean reversion from multiplicative growth', () => {
  const run = simulateEnsemble({ paths: 300, horizon: 20, stepsPerUnit: 50, seed: 8, noise: 'gaussian', gbm: GBM, ou: OU, recordTimes: [20] });
  const ouRates = Array.from(run.ouExact.slope, (b) => reversionRate(b, run.dt));
  const gbmSlopes = Array.from(run.gbmExact.slope);
  close(sampleMoments(ouRates).mean, 2, 0.25);
  assert.ok(gbmSlopes.filter((b) => b > 1 - 2 * run.dt * 0.5).length > 0.8 * gbmSlopes.length);
  close(sampleMoments(run.ouExact.average).mean, timeAverageMean('ou', OU, 20), 1);
});

test('the time averages have the stated means', () => {
  // Midpoint rule on the mean function.
  const n = 100000;
  let g = 0;
  let o = 0;
  const start = { ...OU, y0: 40 };
  for (let i = 0; i < n; i += 1) {
    const t = ((i + 0.5) * 5) / n;
    g += gbmLaw(GBM, t).mean / n;
    o += ouLaw(start, t).mean / n;
  }
  close(timeAverageMean('gbm', GBM, 5), g, 1e-6);
  close(timeAverageMean('ou', start, 5), o, 1e-6);
});

test('the variance of the time average agrees with the double integral of the covariance', () => {
  const T = 3;
  const n = 600;
  const h = T / n;
  const start = { ...OU, y0: 40 };
  let g = 0;
  let o = 0;
  for (let i = 0; i < n; i += 1) {
    const s = (i + 0.5) * h;
    for (let j = 0; j < n; j += 1) {
      const t = (j + 0.5) * h;
      g += 100 ** 2 * Math.exp(0.08 * (s + t)) * Math.expm1(0.09 * Math.min(s, t)) * h * h;
      o += ((900 * (Math.exp(-2 * Math.abs(t - s)) - Math.exp(-2 * (s + t)))) / 4) * h * h;
    }
  }
  close(timeAverageVariance('gbm', GBM, T), g / (T * T), 1e-3 * (g / (T * T)));
  close(timeAverageVariance('ou', start, T), o / (T * T), 1e-3 * (o / (T * T)));
});

test('the barrier probability of GBM agrees with finely monitored paths', () => {
  const p = gbmBarrierProbability(GBM, 70, 2);
  const { uniform } = createRandom(31);
  const dt = 1 / 2000;
  const next = incrementSource('gaussian', uniform, dt);
  let hits = 0;
  const R = 3000;
  for (let r = 0; r < R; r += 1) {
    let logS = 0;
    for (let k = 0; k < 4000; k += 1) {
      logS += 0.035 * dt + 0.3 * next();
      if (logS <= Math.log(0.7)) {
        hits += 1;
        break;
      }
    }
  }
  // Discrete monitoring misses a few crossings: the simulated share lies a little below the exact one.
  assert.ok(hits / R <= p + 0.02 && hits / R >= p - 0.04, `${hits / R} against ${p}`);
  assert.throws(() => gbmBarrierProbability(GBM, 120, 1), RangeError);
});

test('the empirical quantile interpolates linearly between order statistics', () => {
  close(quantile([4, 1, 3, 2], 0.5), 2.5, 1e-12);
  close(quantile([1, 2, 3, 4, 5], 0.9), 4.6, 1e-12);
});
