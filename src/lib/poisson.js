/**
 * The homogeneous Poisson process (homework 9, exercise 1): two simulations
 * built from the definition of the process, neither of which assumes the law
 * of the interarrival times, the theoretical laws of the arrival and
 * interarrival times, and the Kolmogorov–Smirnov comparison of the two.
 *
 * Construction "counts": on [0, T] the number of arrivals is Poisson(λT) and,
 * given their number, the arrivals are independent and uniform on [0, T]
 * (a consequence of the counting definition, proved on the page).
 * Construction "grid": time is cut into slots of width h, and each slot holds
 * an arrival with probability λh, independently of the others (the
 * infinitesimal definition, exact only in the limit h → 0).
 */

import { createRandom } from './random.js';
import { gammaP, poissonPmf } from './stats.js';

/** One draw of a Poisson(mean) variable by inversion (sequential search from 0). */
export function poissonVariate(mean, uniform) {
  if (!(mean >= 0)) throw new RangeError('the mean of a Poisson variable must be non-negative');
  if (mean > 600) throw new RangeError('the sequential search is meant for moderate means (at most 600)');
  const u = uniform();
  let k = 0;
  let p = Math.exp(-mean);
  let cumulative = p;
  while (u > cumulative && p > 0) {
    k += 1;
    p *= mean / k;
    cumulative += p;
  }
  return k;
}

/**
 * Paths of a Poisson process of rate λ on [0, horizon], by the counts construction:
 * N(T) ~ Poisson(λT), then the N(T) arrival times are sorted independent uniforms on [0, T].
 * @returns {Float64Array[]} the sorted arrival times of each path
 */
export function simulateByCounts({ rate, horizon, paths, seed }) {
  if (!(rate > 0) || !(horizon > 0)) throw new RangeError('the rate and the horizon must be positive');
  const { uniform } = createRandom(seed);
  const out = new Array(paths);
  for (let p = 0; p < paths; p += 1) {
    const n = poissonVariate(rate * horizon, uniform);
    const times = new Float64Array(n);
    for (let i = 0; i < n; i += 1) times[i] = horizon * uniform();
    out[p] = times.sort();
  }
  return out;
}

/**
 * Paths of the Bernoulli process that approximates a Poisson process of rate λ: slots of width h,
 * each holding an arrival (at its right end) with probability p = λh. The number of slots from one
 * arrival to the next is the waiting time of a run of independent trials, 1 + ⌊ln U / ln(1 − p)⌋,
 * so only the slots that hold an arrival are generated.
 * @returns {Float64Array[]} the first `arrivals` arrival times of each path
 */
export function simulateOnGrid({ rate, h, arrivals, paths, seed }) {
  const p = rate * h;
  if (!(p > 0 && p < 1)) throw new RangeError('the slot probability λh must lie in (0, 1)');
  const { uniform } = createRandom(seed);
  const logQ = Math.log1p(-p);
  const out = new Array(paths);
  for (let k = 0; k < paths; k += 1) {
    const times = new Float64Array(arrivals);
    let slot = 0;
    for (let i = 0; i < arrivals; i += 1) {
      // 1 − U is uniform on (0, 1], so its logarithm is finite.
      slot += 1 + Math.floor(Math.log(1 - uniform()) / logQ);
      times[i] = slot * h;
    }
    out[k] = times;
  }
  return out;
}

/**
 * The first k interarrival times W_i = T_i − T_{i−1} (T_0 = 0) of every path, pooled.
 * Paths with fewer than k arrivals are an error: their last gap would be censored by the horizon.
 */
export function interarrivalTimes(paths, k) {
  const out = new Float64Array(paths.length * k);
  paths.forEach((times, p) => {
    if (times.length < k) throw new RangeError(`a path has ${times.length} arrivals, fewer than the ${k} requested`);
    let previous = 0;
    for (let i = 0; i < k; i += 1) {
      out[p * k + i] = times[i] - previous;
      previous = times[i];
    }
  });
  return out;
}

/** The k-th arrival time T_k of every path. */
export function arrivalTimes(paths, k) {
  return Float64Array.from(paths, (times) => {
    if (times.length < k) throw new RangeError(`a path has ${times.length} arrivals, fewer than ${k}`);
    return times[k - 1];
  });
}

/** N(t) of every path: the number of arrivals in [0, t]. */
export function countsAt(paths, t) {
  return Int32Array.from(paths, (times) => {
    let n = 0;
    while (n < times.length && times[n] <= t) n += 1;
    return n;
  });
}

/* ------------------------------------------------------------ theoretical laws */

/** The exponential law of rate λ: density, distribution function, mean and variance. */
export const exponentialLaw = (rate) => ({
  pdf: (w) => (w < 0 ? 0 : rate * Math.exp(-rate * w)),
  cdf: (w) => (w <= 0 ? 0 : -Math.expm1(-rate * w)),
  mean: 1 / rate,
  variance: 1 / (rate * rate),
});

/**
 * The Erlang law of T_k, Gamma(k, λ): density λ e^{−λt} (λt)^{k−1}/(k−1)!, distribution function
 * P(N(t) ≥ k) = 1 − Σ_{j<k} e^{−λt}(λt)^j/j! (the regularised incomplete gamma function), mean k/λ,
 * variance k/λ².
 */
export const erlangLaw = (k, rate) => ({
  pdf: (t) => (t <= 0 ? 0 : rate * poissonPmf(k - 1, rate * t)),
  cdf: (t) => (t <= 0 ? 0 : gammaP(k, rate * t)),
  mean: k / rate,
  variance: k / (rate * rate),
});

/** P(N(t) ≥ k) summed from the Poisson law: the route of the proof, checked against gammaP in the tests. */
export function erlangCdfBySum(k, rate, t) {
  let below = 0;
  for (let j = 0; j < k; j += 1) below += poissonPmf(j, rate * t);
  return 1 - below;
}

/**
 * The exact Kolmogorov distance between the law of the grid gap W_h = h·G, G ~ Geometric(λh) on
 * {1, 2, …}, and the exponential law of rate λ. W_h jumps at the multiples of h, so the supremum is
 * attained at a jump, by its left limit or by its value.
 */
export function gridGapDistance(rate, h) {
  const p = rate * h;
  const logQ = Math.log1p(-p);
  let d = 0;
  for (let j = 1; ; j += 1) {
    const F = -Math.expm1(-rate * j * h);
    const left = -Math.expm1((j - 1) * logQ);
    const value = -Math.expm1(j * logQ);
    d = Math.max(d, Math.abs(F - left), Math.abs(F - value));
    if (1 - F < 1e-12 && 1 - value < 1e-12) return d;
  }
}

/* ------------------------------------------------------------ Kolmogorov–Smirnov */

/**
 * The limiting Kolmogorov survival function Q(x) = P(sup|B| > x) = 2 Σ_{k≥1} (−1)^{k−1} e^{−2k²x²},
 * with the Jacobi form √(2π)/x Σ e^{−(2k−1)²π²/(8x²)} for its complement below x = 1.18,
 * where the alternating series converges slowly.
 */
export function kolmogorovSurvival(x) {
  if (x <= 0) return 1;
  if (x < 1.18) {
    let s = 0;
    for (let k = 1; k <= 20; k += 1) s += Math.exp((-((2 * k - 1) ** 2) * Math.PI * Math.PI) / (8 * x * x));
    return Math.max(0, 1 - (Math.sqrt(2 * Math.PI) / x) * s);
  }
  let s = 0;
  for (let k = 1; k <= 100; k += 1) {
    const term = Math.exp(-2 * k * k * x * x);
    s += (k % 2 ? 1 : -1) * term;
    if (term < 1e-17) break;
  }
  return Math.min(1, 2 * s);
}

/**
 * The one-sample Kolmogorov–Smirnov test of a sample against a continuous distribution function:
 * D = sup|F̂ − F| and its p-value, with Stephens's finite-sample correction √n + 0.12 + 0.11/√n.
 */
export function kolmogorovSmirnov(values, cdf) {
  const sorted = Float64Array.from(values).sort();
  const n = sorted.length;
  let d = 0;
  let i = 0;
  while (i < n) {
    const x = sorted[i];
    let j = i;
    while (j < n && sorted[j] === x) j += 1;
    const f = cdf(x);
    d = Math.max(d, Math.abs(i / n - f), Math.abs(j / n - f));
    i = j;
  }
  const root = Math.sqrt(n);
  return { n, d, p: kolmogorovSurvival(d * (root + 0.12 + 0.11 / root)) };
}

/** Mean and unbiased variance of a sample. */
export function sampleMoments(values) {
  const n = values.length;
  let mean = 0;
  for (const v of values) mean += v;
  mean /= n;
  let ss = 0;
  for (const v of values) ss += (v - mean) ** 2;
  return { n, mean, variance: ss / (n - 1) };
}

/** Counts of the values of an integer sample, indices 0..max. */
export function tally(values) {
  const max = Math.max(...values);
  const counts = new Array(max + 1).fill(0);
  for (const v of values) counts[v] += 1;
  return counts;
}

/** Counts of a sample in the bins [edges[i], edges[i+1]); values beyond the last edge are left out. */
export function binCounts(values, edges) {
  const counts = new Array(edges.length - 1).fill(0);
  const width = edges[1] - edges[0];
  for (const v of values) {
    const i = Math.floor((v - edges[0]) / width);
    if (i >= 0 && i < counts.length) counts[i] += 1;
  }
  return counts;
}
