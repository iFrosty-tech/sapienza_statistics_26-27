import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  arrivalTimes,
  binCounts,
  countsAt,
  erlangCdfBySum,
  erlangLaw,
  exponentialLaw,
  gridGapDistance,
  interarrivalTimes,
  kolmogorovSmirnov,
  kolmogorovSurvival,
  poissonVariate,
  sampleMoments,
  simulateByCounts,
  simulateOnGrid,
  tally,
} from '../src/lib/poisson.js';
import { createRandom } from '../src/lib/random.js';
import { poissonPmf } from '../src/lib/stats.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

test('the Poisson sampler reproduces the mean, the variance and the probability of zero', () => {
  const { uniform } = createRandom(11);
  const draws = Array.from({ length: 40000 }, () => poissonVariate(3, uniform));
  const m = sampleMoments(draws);
  close(m.mean, 3, 0.05);
  close(m.variance, 3, 0.1);
  close(draws.filter((d) => d === 0).length / draws.length, Math.exp(-3), 0.01);
  assert.throws(() => poissonVariate(-1, uniform), RangeError);
});

test('the counts construction gives sorted arrivals inside the horizon and Poisson counts', () => {
  const paths = simulateByCounts({ rate: 2, horizon: 5, paths: 4000, seed: 3 });
  for (const times of paths.slice(0, 200)) {
    for (let i = 1; i < times.length; i += 1) assert.ok(times[i] >= times[i - 1]);
    assert.ok(times.every((t) => t >= 0 && t <= 5));
  }
  const n1 = countsAt(paths, 1);
  const m = sampleMoments(n1);
  close(m.mean, 2, 0.06);
  close(m.variance, 2, 0.15);
});

test('the grid construction places arrivals on multiples of h with mean gap 1/λ', () => {
  const h = 0.05;
  const paths = simulateOnGrid({ rate: 2, h, arrivals: 5, paths: 3000, seed: 5 });
  for (const t of paths[0]) close(t / h, Math.round(t / h), 1e-9);
  const w = interarrivalTimes(paths, 5);
  assert.ok(w.every((x) => x >= h - 1e-12));
  close(sampleMoments(w).mean, 0.5, 0.02);
  assert.throws(() => simulateOnGrid({ rate: 2, h: 1, arrivals: 1, paths: 1, seed: 1 }), RangeError);
});

test('interarrival and arrival times are read from the paths, and a censored path is refused', () => {
  const paths = [Float64Array.of(0.5, 1.25, 3), Float64Array.of(1, 2, 2.5)];
  assert.deepEqual([...interarrivalTimes(paths, 3)], [0.5, 0.75, 1.75, 1, 1, 0.5]);
  assert.deepEqual([...arrivalTimes(paths, 2)], [1.25, 2]);
  assert.deepEqual([...countsAt(paths, 2)], [2, 2]);
  assert.throws(() => interarrivalTimes(paths, 4), RangeError);
});

test('the Erlang distribution function is P(N(t) ≥ k), and the Erlang(1) law is the exponential law', () => {
  for (const k of [1, 2, 5, 10]) {
    for (const t of [0.1, 1, 2.5, 7]) close(erlangLaw(k, 2).cdf(t), erlangCdfBySum(k, 2, t), 1e-12);
  }
  for (const t of [0.2, 1, 3]) {
    close(erlangLaw(1, 2).cdf(t), exponentialLaw(2).cdf(t), 1e-14);
    close(erlangLaw(1, 2).pdf(t), exponentialLaw(2).pdf(t), 1e-14);
  }
  // The density is the derivative of the distribution function.
  const d = 1e-6;
  close((erlangLaw(5, 2).cdf(2 + d) - erlangLaw(5, 2).cdf(2 - d)) / (2 * d), erlangLaw(5, 2).pdf(2), 1e-7);
  close(erlangLaw(5, 2).pdf(2), 2 * poissonPmf(4, 4), 1e-15);
});

test('the Kolmogorov distance of the grid gap is 1 − e^{−λh}', () => {
  for (const [rate, h] of [
    [2, 0.25],
    [2, 0.01],
    [0.5, 0.3],
  ]) {
    close(gridGapDistance(rate, h), -Math.expm1(-rate * h), 1e-12);
  }
});

test('the Kolmogorov survival function matches its tabulated values in both forms', () => {
  close(kolmogorovSurvival(1.3581), 0.05, 1e-4);
  close(kolmogorovSurvival(1.2238), 0.1, 1e-4);
  close(kolmogorovSurvival(0.8276), 0.5, 1e-3);
  // The two series agree where they meet.
  assert.ok(Math.abs(kolmogorovSurvival(1.1799) - kolmogorovSurvival(1.1801)) < 1e-3);
  assert.equal(kolmogorovSurvival(0), 1);
});

test('the Kolmogorov–Smirnov test accepts a sample from the law and rejects a sample from another', () => {
  const paths = simulateByCounts({ rate: 2, horizon: 15, paths: 3000, seed: 9 });
  const w = interarrivalTimes(paths, 5);
  assert.ok(kolmogorovSmirnov(w, exponentialLaw(2).cdf).p > 0.01);
  assert.ok(kolmogorovSmirnov(w, exponentialLaw(2.2).cdf).p < 1e-6);
  const d = kolmogorovSmirnov([0.5], (x) => x).d;
  close(d, 0.5);
});

test('tally and binCounts count integer values and equal-width bins', () => {
  assert.deepEqual(tally([0, 2, 2, 3]), [1, 0, 2, 1]);
  assert.deepEqual(binCounts([0, 0.4, 0.5, 1.2, 2.5], [0, 0.5, 1, 1.5]), [2, 1, 1]);
});
