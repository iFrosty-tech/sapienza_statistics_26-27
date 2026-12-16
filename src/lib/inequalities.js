/**
 * Markov's and Chebyshev's inequalities against the exact tails of discrete and continuous laws.
 *
 *   Markov     X ≥ 0, a > 0:   P(X ≥ a) ≤ E[X]/a
 *   Chebyshev  Var X = σ² < ∞, k > 0:   P(|X − μ| ≥ kσ) ≤ 1/k²
 *   Cantelli   (one-sided)     P(X − μ ≥ kσ) ≤ 1/(1 + k²)
 *
 * Every law below is standardised by its own mean and standard deviation and carries its exact upper tail
 * P(X ≥ a) and two-sided tail P(|X − μ| ≥ kσ), with "≥" taken literally, which matters for the atoms of a
 * discrete law. Two laws attain the bounds: the two-point law on {0, a} for Markov, and the three-point law on
 * {μ − kσ, μ, μ + kσ} for Chebyshev.
 */

import { gammaQ, lnGamma } from './stats.js';

export const markovBound = (mean, a) => Math.min(1, mean / a);
export const chebyshevBound = (k) => Math.min(1, 1 / (k * k));
export const cantelliBound = (k) => 1 / (1 + k * k);

/** P(M ≥ j) for M ~ Poisson(λ), summed from the probabilities below j. */
function poissonUpper(lambda, j) {
  if (j <= 0) return 1;
  let below = 0;
  for (let x = 0; x < j; x += 1) below += Math.exp(x * Math.log(lambda) - lambda - lnGamma(x + 1));
  return Math.max(0, 1 - below);
}

/** P(M ≤ j) for M ~ Poisson(λ). */
function poissonLower(lambda, j) {
  if (j < 0) return 0;
  let s = 0;
  for (let x = 0; x <= j; x += 1) s += Math.exp(x * Math.log(lambda) - lambda - lnGamma(x + 1));
  return Math.min(1, s);
}

/** A tolerance below which a computed boundary counts as an atom of a lattice law (μ ± kσ = integer). */
const EPS = 1e-9;

/**
 * The laws of the comparison. Each has mean, sd, nonNegative, upper(a) = P(X ≥ a), twoSided(k) = P(|X − μ| ≥ kσ),
 * and draw(uniform), a sampler by inversion for the empirical checks.
 */
export const LAWS = {
  exponential: {
    id: 'exponential',
    name: 'Exponential(1)',
    kind: 'continuous',
    mean: 1,
    sd: 1,
    nonNegative: true,
    upper: (a) => (a <= 0 ? 1 : Math.exp(-a)),
    twoSided: (k) => Math.exp(-(1 + k)) + (k < 1 ? -Math.expm1(-(1 - k)) : 0),
    draw: (u) => -Math.log(1 - u()),
  },
  uniform: {
    id: 'uniform',
    name: 'Uniform(0, 1)',
    kind: 'continuous',
    mean: 0.5,
    sd: 1 / Math.sqrt(12),
    nonNegative: true,
    upper: (a) => Math.min(1, Math.max(0, 1 - a)),
    twoSided: (k) => Math.max(0, 1 - (2 * k) / Math.sqrt(12)),
    draw: (u) => u(),
  },
  normal: {
    id: 'normal',
    name: 'Normal(0, 1)',
    kind: 'continuous',
    mean: 0,
    sd: 1,
    nonNegative: false,
    upper: (a) => (a >= 0 ? 0.5 * gammaQ(0.5, (a * a) / 2) : 1 - 0.5 * gammaQ(0.5, (a * a) / 2)),
    twoSided: (k) => (k <= 0 ? 1 : gammaQ(0.5, (k * k) / 2)),
    draw: null,
  },
  laplace: {
    id: 'laplace',
    name: 'Laplace, σ = 1',
    kind: 'continuous',
    mean: 0,
    sd: 1,
    nonNegative: false,
    upper: (a) => (a >= 0 ? 0.5 * Math.exp(-a * Math.SQRT2) : 1 - 0.5 * Math.exp(a * Math.SQRT2)),
    twoSided: (k) => Math.min(1, Math.exp(-k * Math.SQRT2)),
    draw: (u) => {
      const v = u() - 0.5;
      return (-Math.sign(v) * Math.log(1 - 2 * Math.abs(v))) / Math.SQRT2;
    },
  },
  pareto: {
    id: 'pareto',
    name: 'Pareto(1, 3)',
    kind: 'continuous',
    mean: 1.5,
    sd: Math.sqrt(0.75),
    nonNegative: true,
    upper: (a) => (a <= 1 ? 1 : a ** -3),
    twoSided: (k) => {
      const s = Math.sqrt(0.75);
      const lo = 1.5 - k * s;
      return Math.min(1, (1.5 + k * s) ** -3 + (lo > 1 ? 1 - lo ** -3 : 0));
    },
    draw: (u) => (1 - u()) ** (-1 / 3),
  },
  poisson: {
    id: 'poisson',
    name: 'Poisson(4)',
    kind: 'discrete',
    mean: 4,
    sd: 2,
    nonNegative: true,
    upper: (a) => poissonUpper(4, Math.ceil(a - EPS)),
    twoSided: (k) => (k <= 0 ? 1 : poissonUpper(4, Math.ceil(4 + 2 * k - EPS)) + poissonLower(4, Math.floor(4 - 2 * k + EPS))),
    draw: (u) => {
      // Inversion on the cumulative probabilities.
      const v = u();
      let x = 0;
      let p = Math.exp(-4);
      let c = p;
      while (v >= c) {
        x += 1;
        p *= 4 / x;
        c += p;
      }
      return x;
    },
  },
};

/** The two-point law on {0, a} with mean μ ≤ a, for which Markov's inequality at a is an equality. */
export function markovExtremal(mean, a) {
  if (!(mean > 0 && mean <= a)) throw new RangeError('the extremal law needs 0 < μ ≤ a');
  return { values: [0, a], probabilities: [1 - mean / a, mean / a], mean, tailAt: mean / a };
}

/** The three-point law on {−k, 0, k} (μ = 0, σ = 1) for which Chebyshev's inequality at k ≥ 1 is an equality. */
export function chebyshevExtremal(k) {
  if (!(k >= 1)) throw new RangeError('the extremal law needs k ≥ 1');
  const p = 1 / (2 * k * k);
  return {
    values: [-k, 0, k],
    probabilities: [p, 1 - 2 * p, p],
    twoSided: (j) => (j <= 0 ? 1 : j <= k + EPS ? 1 / (k * k) : 0),
  };
}

/** The mean and the variance of a finite law, for the checks. */
export function finiteLawMoments({ values, probabilities }) {
  const mean = values.reduce((s, v, i) => s + v * probabilities[i], 0);
  const variance = values.reduce((s, v, i) => s + (v - mean) ** 2 * probabilities[i], 0);
  return { mean, variance };
}

/**
 * The empirical versions of the two inequalities: for the empirical law of a sample, which puts mass 1/n on
 * each value, Markov's and Chebyshev's inequalities hold exactly, with the sample mean and the standard deviation
 * of divisor n in place of μ and σ.
 */
export function empiricalTails(values, { a, k }) {
  const n = values.length;
  let mean = 0;
  for (const v of values) mean += v;
  mean /= n;
  let ss = 0;
  for (const v of values) ss += (v - mean) ** 2;
  const sd = Math.sqrt(ss / n);
  let above = 0;
  let far = 0;
  for (const v of values) {
    if (a !== undefined && v >= a) above += 1;
    if (k !== undefined && Math.abs(v - mean) >= k * sd) far += 1;
  }
  return { n, mean, sd, upper: above / n, twoSided: far / n };
}

/**
 * Paths needed for a Monte Carlo mean to fall within ε of its expectation with probability at least 1 − δ:
 * by Chebyshev, n ≥ σ²/(ε²δ), for any law of finite variance; by the central limit theorem, n ≈ (z σ/ε)², an
 * approximation for large n. The ratio of the two is 1/(δ z²), whatever σ and ε.
 */
export function chebyshevSampleSize(sd, eps, delta) {
  return Math.ceil((sd * sd) / (eps * eps * delta));
}

export function normalSampleSize(sd, eps, z) {
  return Math.ceil(((z * sd) / eps) ** 2);
}
