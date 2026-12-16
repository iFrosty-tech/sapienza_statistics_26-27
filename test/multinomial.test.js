import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  binomialTotalVariation,
  countVectors,
  limitConstant,
  couplingBound,
  multinomialMoments,
  multinomialPgf,
  multinomialPmf,
  pmfFactors,
  poissonProductPgf,
  poissonProductPmf,
  simulateCounts,
  totalVariation,
} from '../src/lib/multinomial.js';
import { binomialPmf, lnChoose, poissonPmf } from '../src/lib/stats.js';
import { createRandom } from '../src/lib/random.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
const L = [1, 2.5];

test('the multinomial probability agrees with the multinomial coefficient formula', () => {
  const n = 12;
  const p = L.map((l) => l / n);
  for (const [a, b] of [
    [0, 0],
    [2, 3],
    [5, 7],
    [1, 0],
  ]) {
    const log = lnChoose(n, a) + lnChoose(n - a, b) + a * Math.log(p[0]) + b * Math.log(p[1]) + (n - a - b) * Math.log(1 - p[0] - p[1]);
    close(multinomialPmf(n, L, [a, b]), Math.exp(log), 1e-12);
  }
  assert.equal(multinomialPmf(5, L, [3, 3]), 0);
});

test('the probabilities of each law sum to one', () => {
  let total = 0;
  for (const c of countVectors(2, 20, 20)) total += multinomialPmf(20, L, c);
  close(total, 1, 1e-12);
  let poisson = 0;
  for (const c of countVectors(2, 40)) poisson += poissonProductPmf(L, c);
  close(poisson, 1, 1e-12);
});

test('the three factors of the proof tend to 1, stay fixed and tend to exp(−Λ)', () => {
  const counts = [3, 4];
  for (const n of [1e3, 1e6, 1e9]) {
    const f = pmfFactors(n, L, counts);
    close(Math.exp(f.falling), 1, 30 / n);
    close(Math.exp(f.remainder), Math.exp(-3.5), 30 / n);
    close(f.poisson, 3 * Math.log(1) + 4 * Math.log(2.5) - Math.log(6) - Math.log(24), 1e-12);
  }
  close(multinomialPmf(1e9, L, counts), poissonProductPmf(L, counts), 1e-10);
});

test('one category reduces to the binomial law and its Poisson limit', () => {
  for (const k of [0, 1, 4]) close(multinomialPmf(40, [3], [k]), binomialPmf(40, k, 3 / 40), 1e-12);
  close(poissonProductPmf([3], [4]), poissonPmf(4, 3), 1e-15);
});

test('the total variation distance falls as 1/n, below the coupling bound', () => {
  let previous = Infinity;
  for (const n of [10, 100, 1000, 10000]) {
    const { distance, unaccounted } = totalVariation(n, L, 30);
    assert.ok(unaccounted < 1e-12);
    assert.ok(distance < previous);
    assert.ok(distance <= couplingBound(n, L));
    assert.ok(couplingBound(n, L) <= 3.5 ** 2 / n);
    previous = distance;
  }
  const d1 = totalVariation(1000, L, 30).distance;
  const d2 = totalVariation(10000, L, 30).distance;
  close(d1 / d2, 10, 0.2);
});

test('the joint distance equals the distance between the binomial total and its Poisson limit', () => {
  for (const n of [5, 40, 2000]) close(totalVariation(n, L, 30).distance, binomialTotalVariation(n, 3.5, 60), 1e-12);
  close(totalVariation(30, [0.5, 1, 2], 20).distance, binomialTotalVariation(30, 3.5, 60), 1e-12);
});

test('n times the distance converges to the constant of the expansion', () => {
  const c = limitConstant(3.5, 60);
  close(1e6 * binomialTotalVariation(1e6, 3.5, 60), c, 1e-4);
  close(1e3 * binomialTotalVariation(1e3, 3.5, 60), c, 0.01);
});

test('the total variation of one Bernoulli trial against the Poisson law is the coupling bound', () => {
  const q = 0.3;
  const tv = 0.5 * (Math.abs(1 - q - Math.exp(-q)) + Math.abs(q - q * Math.exp(-q)) + (1 - Math.exp(-q) - q * Math.exp(-q)));
  close(couplingBound(1, [q]), tv, 1e-15);
});

test('the moments are those of the multinomial law and the covariance vanishes as n grows', () => {
  const m = multinomialMoments(50, L);
  close(m.variances[0], 1 * (1 - 1 / 50), 1e-15);
  close(m.covariance(0, 1), -2.5 / 50, 1e-15);
  assert.ok(m.correlation(0, 1) < 0);
  close(multinomialMoments(1e8, L).correlation(0, 1), 0, 1e-7);
});

test('the generating function converges to that of independent Poisson counts', () => {
  const z = [0.3, 1.7];
  close(multinomialPgf(1e7, L, z), poissonProductPgf(L, z), 1e-6);
  // The generating function at n = 3 equals the expectation over the exact law.
  let e = 0;
  for (const c of countVectors(2, 3, 3)) e += multinomialPmf(4, L, c) * z[0] ** c[0] * z[1] ** c[1];
  for (const c of [[4, 0], [0, 4], [3, 1], [1, 3], [2, 2]]) e += multinomialPmf(4, L, c) * z[0] ** c[0] * z[1] ** c[1];
  close(e, multinomialPgf(4, L, z), 1e-12);
});

test('simulated trials reproduce the exact joint law', () => {
  const draws = simulateCounts(20, L, 40000, createRandom(3).uniform);
  const share = draws.filter(([a, b]) => a === 1 && b === 2).length / draws.length;
  close(share, multinomialPmf(20, L, [1, 2]), 0.008);
  const mean = draws.reduce((s, [a]) => s + a, 0) / draws.length;
  close(mean, 1, 0.02);
});

test('invalid rates and numbers of trials are refused', () => {
  assert.throws(() => multinomialPmf(3, L, [1, 1]), RangeError);
  assert.throws(() => multinomialPmf(10, [1, -1], [1, 1]), RangeError);
  assert.throws(() => multinomialPmf(10, L, [1]), RangeError);
});
