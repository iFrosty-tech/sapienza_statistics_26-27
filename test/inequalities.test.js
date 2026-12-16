import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LAWS,
  cantelliBound,
  chebyshevBound,
  chebyshevExtremal,
  chebyshevSampleSize,
  empiricalTails,
  finiteLawMoments,
  markovBound,
  markovExtremal,
  normalSampleSize,
} from '../src/lib/inequalities.js';
import { createRandom } from '../src/lib/random.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
const grid = Array.from({ length: 81 }, (_, i) => 0.05 + i * 0.0625);

test('every law of the comparison respects Chebyshev’s bound', () => {
  for (const law of Object.values(LAWS)) {
    for (const k of grid) assert.ok(law.twoSided(k) <= chebyshevBound(k) + 1e-12, `${law.name} breaks the bound at k = ${k}`);
  }
});

test('every non-negative law respects Markov’s bound', () => {
  for (const law of Object.values(LAWS).filter((l) => l.nonNegative)) {
    for (const a of grid) assert.ok(law.upper(a) <= markovBound(law.mean, a) + 1e-12, `${law.name} breaks the bound at a = ${a}`);
  }
});

test('the exact tails are those of the named laws', () => {
  close(LAWS.normal.twoSided(1.959963984540054), 0.05, 1e-12);
  close(LAWS.normal.upper(0), 0.5, 1e-15);
  close(LAWS.normal.upper(-1.959963984540054), 0.975, 1e-12);
  close(LAWS.exponential.twoSided(2), Math.exp(-3), 1e-15);
  close(LAWS.exponential.twoSided(0.5), Math.exp(-1.5) + 1 - Math.exp(-0.5), 1e-15);
  close(LAWS.uniform.twoSided(1), 1 - 1 / Math.sqrt(3), 1e-15);
  close(LAWS.laplace.twoSided(2), Math.exp(-2 * Math.SQRT2), 1e-15);
  close(LAWS.pareto.upper(2), 1 / 8, 1e-15);
  // Poisson(4), σ = 2: |X − 4| ≥ 4 means X = 0 or X ≥ 8, the atoms at the boundary included.
  const p = (x) => (Math.exp(-4) * 4 ** x) / [1, 1, 2, 6, 24, 120, 720, 5040][x];
  let below8 = 0;
  for (let x = 0; x < 8; x += 1) below8 += p(x);
  close(LAWS.poisson.twoSided(2), p(0) + 1 - below8, 1e-12);
  close(LAWS.poisson.upper(1), 1 - p(0), 1e-12);
  close(LAWS.poisson.upper(0.5), 1 - p(0), 1e-12);
});

test('the samplers reproduce the mean and standard deviation of their laws', () => {
  for (const law of Object.values(LAWS).filter((l) => l.draw)) {
    const { uniform } = createRandom(17);
    const xs = Array.from({ length: 60000 }, () => law.draw(uniform));
    // k = 2.1 keeps the boundary μ ± kσ off the atoms of the Poisson law, which the sample moments would shift.
    const e = empiricalTails(xs, { a: law.mean + law.sd, k: 2.1 });
    close(e.mean, law.mean, 0.02);
    // The Pareto(1, 3) variance converges slowly (its fourth moment is infinite).
    close(e.sd, law.sd, law.id === 'pareto' ? 0.12 : 0.02);
    close(e.twoSided, law.twoSided(2.1), law.id === 'pareto' ? 0.01 : 0.006);
  }
});

test('the extremal laws attain the two bounds', () => {
  const m = markovExtremal(1, 4);
  const mm = finiteLawMoments(m);
  close(mm.mean, 1, 1e-15);
  close(m.tailAt, markovBound(1, 4), 1e-15);
  const c = chebyshevExtremal(2);
  const cm = finiteLawMoments(c);
  close(cm.mean, 0, 1e-15);
  close(cm.variance, 1, 1e-15);
  close(c.twoSided(2), chebyshevBound(2), 1e-15);
  assert.equal(c.twoSided(2.01), 0);
  assert.throws(() => chebyshevExtremal(0.5), RangeError);
  assert.throws(() => markovExtremal(5, 4), RangeError);
});

test('the inequalities hold exactly for the empirical law of any sample', () => {
  const { uniform } = createRandom(23);
  for (let r = 0; r < 200; r += 1) {
    const xs = Array.from({ length: 5 + (r % 40) }, () => (uniform() < 0.3 ? 10 * uniform() ** 4 : uniform()));
    for (const k of [0.5, 1, 1.5, 2, 3]) {
      const e = empiricalTails(xs, { a: k, k });
      assert.ok(e.upper <= e.mean / k + 1e-12);
      assert.ok(e.twoSided <= chebyshevBound(k) + 1e-12);
    }
  }
});

test('Cantelli’s one-sided bound is below Chebyshev’s and attained by a two-point law', () => {
  for (const k of [0.5, 1, 2, 3]) assert.ok(cantelliBound(k) <= chebyshevBound(k));
  // X = k with probability 1/(1 + k²), −1/k otherwise: mean 0, variance 1, P(X ≥ k) = 1/(1 + k²).
  const k = 2;
  const law = { values: [-1 / k, k], probabilities: [k * k / (1 + k * k), 1 / (1 + k * k)] };
  const m = finiteLawMoments(law);
  close(m.mean, 0, 1e-15);
  close(m.variance, 1, 1e-15);
});

test('Chebyshev asks for 1/(δz²) times the paths of the normal approximation', () => {
  assert.equal(chebyshevSampleSize(10, 1, 0.05), 2000);
  assert.equal(normalSampleSize(10, 1, 1.959963984540054), 385);
  close(chebyshevSampleSize(100, 1, 0.05) / normalSampleSize(100, 1, 1.959963984540054), 1 / (0.05 * 1.959963984540054 ** 2), 0.01);
});
