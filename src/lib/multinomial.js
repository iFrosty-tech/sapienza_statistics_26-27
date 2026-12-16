/**
 * The Poisson law as the limit of the multinomial law.
 *
 * n independent trials each fall in one of k + 1 categories: category i ∈ {1, …, k} with probability
 * p_i = λ_i/n, and the remaining category 0 with probability 1 − Λ/n, Λ = λ_1 + … + λ_k. The counts
 * (N_1, …, N_k) of the first k categories are multinomial; as n → ∞ with the λ_i fixed they converge
 * to independent Poisson variables of means λ_1, …, λ_k.
 *
 * The joint probability is computed as the product of the three factors of the proof,
 *
 *   P(N = (n_1, …, n_k)) = [n!/((n − s)! n^s)] · [Π λ_i^{n_i}/n_i!] · [(1 − Λ/n)^{n − s}],  s = Σ n_i,
 *
 * the first tending to 1, the second fixed and the third tending to e^{−Λ}. The first factor is the
 * product Π_{j<s}(1 − j/n), summed in logarithms with log1p, which keeps full relative precision for
 * n up to 10^9, where the n!/(n − s)! of a log-gamma difference would lose it.
 */

import { lnGamma } from './stats.js';

/** Λ = Σλ_i, rejecting a vector that is not positive or a number of trials n ≤ Λ (p_0 would not be positive). */
function totalRate(lambdas, n) {
  if (!lambdas.length || lambdas.some((l) => !(l > 0))) throw new RangeError('the rates λ_i must be positive');
  const total = lambdas.reduce((s, l) => s + l, 0);
  if (n !== undefined && !(Number.isInteger(n) && n > total)) throw new RangeError(`the number of trials must be an integer above Λ = ${total}`);
  return total;
}

/** The logarithms of the three factors of the multinomial probability of the counts. */
export function pmfFactors(n, lambdas, counts) {
  const total = totalRate(lambdas, n);
  const s = counts.reduce((a, c) => a + c, 0);
  if (counts.length !== lambdas.length || counts.some((c) => !Number.isInteger(c) || c < 0)) throw new RangeError('the counts must be k non-negative integers');
  if (s > n) return { falling: -Infinity, poisson: 0, remainder: 0, s };
  let falling = 0;
  for (let j = 1; j < s; j += 1) falling += Math.log1p(-j / n);
  let poisson = 0;
  counts.forEach((c, i) => {
    poisson += c * Math.log(lambdas[i]) - lnGamma(c + 1);
  });
  return { falling, poisson, remainder: (n - s) * Math.log1p(-total / n), s };
}

/** P(N_1 = n_1, …, N_k = n_k) for the multinomial counts of n trials with p_i = λ_i/n. */
export function multinomialPmf(n, lambdas, counts) {
  const f = pmfFactors(n, lambdas, counts);
  return f.falling === -Infinity ? 0 : Math.exp(f.falling + f.poisson + f.remainder);
}

/** The joint probability of independent Poisson counts of means λ_i: Π e^{−λ_i} λ_i^{n_i}/n_i!. */
export function poissonProductPmf(lambdas, counts) {
  const total = totalRate(lambdas);
  let log = -total;
  counts.forEach((c, i) => {
    log += c * Math.log(lambdas[i]) - lnGamma(c + 1);
  });
  return Math.exp(log);
}

/** Every vector of k non-negative integers, each at most `cutoff`, whose sum is at most `maxSum`. */
export function* countVectors(k, cutoff, maxSum = Infinity) {
  const v = new Array(k).fill(0);
  function* walk(i, used) {
    if (i === k) {
      yield v.slice();
      return;
    }
    for (let c = 0; c <= cutoff && used + c <= maxSum; c += 1) {
      v[i] = c;
      yield* walk(i + 1, used + c);
    }
  }
  yield* walk(0, 0);
}

/**
 * The total variation distance sup_A |P(N ∈ A) − P(Π ∈ A)| = ½ Σ |p(x) − q(x)| between the multinomial counts and
 * the independent Poisson counts, summed over every vector with coordinates up to `cutoff`. `unaccounted`
 * is the probability mass of the two laws outside that box; the distance is exact to within it.
 */
export function totalVariation(n, lambdas, cutoff) {
  let sum = 0;
  let massP = 0;
  let massQ = 0;
  for (const counts of countVectors(lambdas.length, cutoff, n)) {
    const p = multinomialPmf(n, lambdas, counts);
    const q = poissonProductPmf(lambdas, counts);
    sum += Math.abs(p - q);
    massP += p;
    massQ += q;
  }
  // The Poisson mass outside the box, with vectors whose sum exceeds n, where the multinomial has none.
  for (const counts of countVectors(lambdas.length, cutoff)) {
    if (counts.reduce((a, c) => a + c, 0) > n) {
      const q = poissonProductPmf(lambdas, counts);
      sum += q;
      massQ += q;
    }
  }
  return { distance: 0.5 * sum, unaccounted: Math.max(0, 1 - massP) + Math.max(0, 1 - massQ) };
}

/**
 * The total variation distance between Bin(n, Λ/n) and Poisson(Λ). Given their total S = s, both the
 * multinomial counts and the independent Poisson counts split s by the multinomial law of probabilities
 * λ_i/Λ, so the joint distance equals this one-dimensional distance between the laws of the totals.
 */
export function binomialTotalVariation(n, total, cutoff) {
  let sum = 0;
  for (let x = 0; x <= cutoff; x += 1) {
    const p = x <= n ? multinomialPmf(n, [total], [x]) : 0;
    sum += Math.abs(p - poissonProductPmf([total], [x]));
  }
  return 0.5 * sum;
}

/**
 * The limit of n·d_TV as n → ∞: (Λ²/4) Σ_x |q(x) − 2q(x − 1) + q(x − 2)|, q the Poisson(Λ) probabilities.
 * It follows from the expansion of the ratio of generating functions,
 * (1 + Λ(z − 1)/n)^n e^{−Λ(z − 1)} = 1 − Λ²(z − 1)²/(2n) + O(n^{−2}).
 */
export function limitConstant(total, cutoff) {
  const q = (x) => (x < 0 ? 0 : poissonProductPmf([total], [x]));
  let sum = 0;
  for (let x = 0; x <= cutoff + 2; x += 1) sum += Math.abs(q(x) - 2 * q(x - 1) + q(x - 2));
  return (total * total * sum) / 4;
}

/**
 * The coupling bound of the proof: one trial against independent Poisson(p_i) counts differs with
 * probability at most d_TV(Bernoulli(q), Poisson(q)) = q(1 − e^{−q}), q = Λ/n, and n independent trials
 * add their distances, so d_TV ≤ n q (1 − e^{−q}) ≤ Λ²/n.
 */
export function couplingBound(n, lambdas) {
  const q = totalRate(lambdas, n) / n;
  return n * q * -Math.expm1(-q);
}

/** The exact moments of the counts: E[N_i] = λ_i, Var[N_i] = λ_i(1 − λ_i/n), Cov(N_i, N_j) = −λ_iλ_j/n. */
export function multinomialMoments(n, lambdas) {
  totalRate(lambdas, n);
  const variances = lambdas.map((l) => l * (1 - l / n));
  const covariance = (i, j) => (i === j ? variances[i] : (-lambdas[i] * lambdas[j]) / n);
  const correlation = (i, j) => covariance(i, j) / Math.sqrt(variances[i] * variances[j]);
  return { means: lambdas.slice(), variances, covariance, correlation };
}

/**
 * The joint probability generating function E[Π z_i^{N_i}] = (1 + Σ λ_i(z_i − 1)/n)^n of the counts, and
 * its limit exp(Σ λ_i(z_i − 1)), the generating function of independent Poisson counts.
 */
export function multinomialPgf(n, lambdas, z) {
  totalRate(lambdas, n);
  const x = lambdas.reduce((s, l, i) => s + l * (z[i] - 1), 0) / n;
  return Math.exp(n * Math.log1p(x));
}

export const poissonProductPgf = (lambdas, z) => Math.exp(lambdas.reduce((s, l, i) => s + l * (z[i] - 1), 0));

/**
 * Simulates the counts of n trials directly, one categorical draw per trial (the definition, used to
 * check the exact formulas): returns an array of `replicates` count vectors.
 */
export function simulateCounts(n, lambdas, replicates, uniform) {
  totalRate(lambdas, n);
  const edges = [];
  let acc = 0;
  for (const l of lambdas) {
    acc += l / n;
    edges.push(acc);
  }
  return Array.from({ length: replicates }, () => {
    const counts = new Array(lambdas.length).fill(0);
    for (let t = 0; t < n; t += 1) {
      const u = uniform();
      if (u >= acc) continue;
      let i = 0;
      while (u >= edges[i]) i += 1;
      counts[i] += 1;
    }
    return counts;
  });
}
