/**
 * Geometric Brownian motion and the Ornstein–Uhlenbeck process, obtained by
 * modifying the random walk of homework 3.
 *
 * The walk of homework 3 updates a score additively, S_{k+1} = S_k + X_{k+1},
 * with Rademacher increments X ∈ {−1, +1}. Rescaled by ΔW_k = √Δ·X_k it is a
 * path of Brownian motion on the grid t_k = kΔ (Donsker's theorem), and every
 * process of this module is one more line on top of it, the Euler–Maruyama
 * update of the stochastic differential equation dY = a(Y) dt + b(Y) dW:
 *
 *   Y_{k+1} = Y_k + a(Y_k)·Δ + b(Y_k)·ΔW_k,
 *
 *   Brownian motion   a(y) = 0,           b(y) = 1      (the walk itself)
 *   geometric BM      a(y) = μy,          b(y) = σy     (multiplicative steps)
 *   Ornstein–Uhlenbeck a(y) = θ(m − y),   b(y) = σ      (a pull towards m)
 *
 * The driving increments are either the Rademacher steps ±√Δ of homework 3 or
 * Gaussian steps √Δ·Z, Z ~ N(0, 1). The exact solutions serve as references:
 * GBM is the explicit function S₀ exp((μ − σ²/2)t + σW_t) of the same path W,
 * and the OU process has the exact Gaussian autoregression
 * X_{k+1} = m + (X_k − m)e^{−θΔ} + σ√((1 − e^{−2θΔ})/(2θ))·Z_k.
 *
 * All paths of one run draw from one seeded Mulberry32 stream
 * (src/lib/random.js), path after path, so that every number is reproducible.
 */

import { createRandom } from './random.js';
import { invNorm, normCdf } from './normal.js';

/** The three models as drift and diffusion coefficients, the only lines that change between them. */
export const MODELS = {
  brownian: {
    drift: () => () => 0,
    diffusion: () => () => 1,
  },
  gbm: {
    drift: ({ mu }) => (y) => mu * y,
    diffusion: ({ sigma }) => (y) => sigma * y,
  },
  ou: {
    drift: ({ theta, m }) => (y) => theta * (m - y),
    diffusion: ({ sigma }) => () => sigma,
  },
};

/**
 * A source of Brownian increments on a grid of step Δ: Rademacher steps ±√Δ (the walk of homework 3)
 * or Gaussian steps √Δ·Z, the second normal of each Box–Muller pair kept for the next call.
 * @param {'rademacher' | 'gaussian'} noise
 * @param {() => number} uniform
 * @param {number} dt
 * @returns {() => number}
 */
export function incrementSource(noise, uniform, dt) {
  const root = Math.sqrt(dt);
  if (noise === 'rademacher') return () => (uniform() < 0.5 ? -root : root);
  if (noise !== 'gaussian') throw new RangeError(`unknown noise "${noise}"`);
  let spare = null;
  return () => {
    if (spare !== null) {
      const z = spare;
      spare = null;
      return root * z;
    }
    const radius = Math.sqrt(-2 * Math.log(1 - uniform()));
    const angle = 2 * Math.PI * uniform();
    spare = radius * Math.sin(angle);
    return root * radius * Math.cos(angle);
  };
}

/** One Euler–Maruyama step of dY = a(Y) dt + b(Y) dW. */
export const eulerStep = (y, a, b, dt, dW) => y + a(y) * dt + b(y) * dW;

/**
 * Euler–Maruyama paths of a model on a given sequence of increments.
 * @param {'brownian' | 'gbm' | 'ou'} model
 * @param {object} params y0 and the coefficients of the model
 * @param {ArrayLike<number>} dW Brownian increments
 * @param {number} dt
 * @returns {Float64Array} the path Y_0, …, Y_K
 */
export function eulerPath(model, params, dW, dt) {
  const a = MODELS[model].drift(params);
  const b = MODELS[model].diffusion(params);
  const out = new Float64Array(dW.length + 1);
  out[0] = params.y0;
  for (let k = 0; k < dW.length; k += 1) out[k + 1] = eulerStep(out[k], a, b, dt, dW[k]);
  return out;
}

/** The exact GBM path S₀ exp((μ − σ²/2)t_k + σW_k) on the Brownian path of the increments. */
export function gbmExactPath({ y0, mu, sigma }, dW, dt) {
  const out = new Float64Array(dW.length + 1);
  out[0] = y0;
  let w = 0;
  for (let k = 0; k < dW.length; k += 1) {
    w += dW[k];
    out[k + 1] = y0 * Math.exp((mu - 0.5 * sigma * sigma) * (k + 1) * dt + sigma * w);
  }
  return out;
}

/**
 * The exact OU autoregression driven by the standardised increments Z_k = ΔW_k/√Δ: exact in law when
 * the increments are Gaussian, exact in its first two moments when they are Rademacher.
 */
export function ouExactPath({ y0, theta, m, sigma }, dW, dt) {
  const phi = Math.exp(-theta * dt);
  const scale = sigma * Math.sqrt(-Math.expm1(-2 * theta * dt) / (2 * theta)) / Math.sqrt(dt);
  const out = new Float64Array(dW.length + 1);
  out[0] = y0;
  for (let k = 0; k < dW.length; k += 1) out[k + 1] = m + (out[k] - m) * phi + scale * dW[k];
  return out;
}

/* ------------------------------------------------------------ exact laws */

/**
 * The law of S_t for GBM: log S_t ~ N(log S₀ + (μ − σ²/2)t, σ²t), so S_t is log-normal with
 * mean S₀e^{μt}, variance S₀²e^{2μt}(e^{σ²t} − 1) and median S₀e^{(μ − σ²/2)t}.
 */
export function gbmLaw({ y0, mu, sigma }, t) {
  const logMean = Math.log(y0) + (mu - 0.5 * sigma * sigma) * t;
  const logSd = sigma * Math.sqrt(t);
  const mean = y0 * Math.exp(mu * t);
  return {
    mean,
    variance: mean * mean * Math.expm1(sigma * sigma * t),
    median: Math.exp(logMean),
    logMean,
    logSd,
    cdf: (s) => (s <= 0 ? 0 : t === 0 ? (s >= y0 ? 1 : 0) : normCdf((Math.log(s) - logMean) / logSd)),
    quantile: (p) => Math.exp(logMean + logSd * invNorm(p)),
  };
}

/**
 * The law of X_t for the OU process started at x₀: normal with mean m + (x₀ − m)e^{−θt} and variance
 * σ²(1 − e^{−2θt})/(2θ); t = Infinity gives the stationary law N(m, σ²/(2θ)).
 */
export function ouLaw({ y0, theta, m, sigma }, t) {
  const decay = t === Infinity ? 0 : Math.exp(-theta * t);
  const mean = m + (y0 - m) * decay;
  const variance = t === Infinity ? (sigma * sigma) / (2 * theta) : (sigma * sigma * -Math.expm1(-2 * theta * t)) / (2 * theta);
  const sd = Math.sqrt(variance);
  return {
    mean,
    variance,
    median: mean,
    cdf: (x) => (sd === 0 ? (x >= mean ? 1 : 0) : normCdf((x - mean) / sd)),
    quantile: (p) => mean + sd * invNorm(p),
  };
}

/** The OU autocorrelation at lag h in the stationary regime, e^{−θh}, and the half-life ln 2/θ of a deviation. */
export const ouAutocorrelation = (theta, h) => Math.exp(-theta * Math.abs(h));
export const ouHalfLife = (theta) => Math.LN2 / theta;

/** E[(1/T)∫₀ᵀ S_t dt] = S₀(e^{μT} − 1)/(μT) for GBM, and m + (x₀ − m)(1 − e^{−θT})/(θT) for OU. */
export function timeAverageMean(model, params, T) {
  if (model === 'gbm') return params.mu === 0 ? params.y0 : (params.y0 * Math.expm1(params.mu * T)) / (params.mu * T);
  if (model === 'ou') return params.m + ((params.y0 - params.m) * -Math.expm1(-params.theta * T)) / (params.theta * T);
  throw new RangeError(`no time average for "${model}"`);
}

/**
 * Var[(1/T)∫₀ᵀ Y_t dt]. For GBM, from E[S_sS_t] = S₀²e^{μ(s+t)}e^{σ² min(s,t)}:
 *   E[(∫S)²] = 2S₀²/(μ + σ²) · [(e^{(2μ+σ²)T} − 1)/(2μ + σ²) − (e^{μT} − 1)/μ];
 * for OU, from Cov(X_s, X_t) = σ²(e^{−θ|t−s|} − e^{−θ(s+t)})/(2θ):
 *   Var[∫X] = (σ²/θ²)[T − 2(1 − e^{−θT})/θ + (1 − e^{−2θT})/(2θ)].
 */
export function timeAverageVariance(model, params, T) {
  if (model === 'gbm') {
    const { y0, mu, sigma } = params;
    const s2 = sigma * sigma;
    const growth = mu === 0 ? T : Math.expm1(mu * T) / mu;
    const second = ((2 * y0 * y0) / (mu + s2)) * (Math.expm1((2 * mu + s2) * T) / (2 * mu + s2) - growth);
    const mean = timeAverageMean('gbm', params, T) * T;
    return (second - mean * mean) / (T * T);
  }
  if (model === 'ou') {
    const { theta, sigma } = params;
    const v = ((sigma * sigma) / (theta * theta)) * (T + (2 * Math.expm1(-theta * T)) / theta - Math.expm1(-2 * theta * T) / (2 * theta));
    return v / (T * T);
  }
  throw new RangeError(`no time average for "${model}"`);
}

/**
 * P(min_{t ≤ T} S_t ≤ L) for GBM and a barrier L < S₀, by the reflection principle for the Brownian motion with
 * drift ν = μ − σ²/2 of log S: Φ((−b − νT)/(σ√T)) + e^{−2νb/σ²} Φ((−b + νT)/(σ√T)), b = ln(S₀/L). Continuous
 * monitoring: a path observed on a grid crosses less often.
 */
export function gbmBarrierProbability({ y0, mu, sigma }, level, T) {
  if (!(level > 0 && level < y0)) throw new RangeError('the barrier must lie between 0 and S0');
  const nu = mu - 0.5 * sigma * sigma;
  const b = Math.log(y0 / level);
  const s = sigma * Math.sqrt(T);
  return normCdf((-b - nu * T) / s) + Math.exp((-2 * nu * b) / (sigma * sigma)) * normCdf((-b + nu * T) / s);
}

/**
 * The exact mean and variance of the Euler–Maruyama scheme after K steps of size Δ, for either noise
 * (only the first two moments of the increments enter):
 *   GBM  E[S_K] = S₀(1 + μΔ)^K, E[S_K²] = S₀²((1 + μΔ)² + σ²Δ)^K;
 *   OU   E[X_K] = m + (x₀ − m)a^K, Var[X_K] = σ²Δ(1 − a^{2K})/(1 − a²), a = 1 − θΔ,
 * whose stationary variance σ²/(θ(2 − θΔ)) exists only for 0 < θΔ < 2.
 */
export function eulerMoments(model, params, dt, K) {
  if (model === 'gbm') {
    const { y0, mu, sigma } = params;
    const mean = y0 * (1 + mu * dt) ** K;
    const second = y0 * y0 * ((1 + mu * dt) ** 2 + sigma * sigma * dt) ** K;
    return { mean, variance: second - mean * mean };
  }
  if (model === 'ou') {
    const { y0, theta, m, sigma } = params;
    const a = 1 - theta * dt;
    const a2 = a * a;
    const variance = a2 === 1 ? sigma * sigma * dt * K : (sigma * sigma * dt * (1 - a2 ** K)) / (1 - a2);
    return { mean: m + (y0 - m) * a ** K, variance };
  }
  throw new RangeError(`no Euler moments for "${model}"`);
}

/** The stationary variance of the Euler OU scheme, σ²/(θ(2 − θΔ)), or Infinity when θΔ ≥ 2 (the scheme explodes). */
export function eulerOuStationaryVariance({ theta, sigma }, dt) {
  const r = theta * dt;
  return r > 0 && r < 2 ? (sigma * sigma) / (theta * (2 - r)) : Infinity;
}

/* ------------------------------------------------------------ ensembles */

/**
 * OLS slope b of y_{k+1} on y_k along one path, from running sums; reversionRate turns it into −ln(b)/Δ.
 * For an OU path b estimates e^{−θΔ}; for a GBM path the true slope is e^{μΔ} ≥ 1, yet on short paths the
 * estimate falls below 1 more often than not, the bias of least squares near a unit root.
 */
function arSlope(sums, K) {
  const { sx, sy, sxx, sxy } = sums;
  const den = sxx - (sx * sx) / K;
  return (sxy - (sx * sy) / K) / den;
}

/**
 * Simulates `paths` paths on [0, horizon] with `stepsPerUnit` steps per unit of time. Every path draws one
 * sequence of increments and drives with it the Euler scheme of GBM and of OU (the modified walk) and their
 * exact solutions, so that the four processes of one path share their noise.
 *
 * Returned, for each process key (gbmEuler, gbmExact, ouEuler, ouExact):
 *   at[j]       Float64Array of the values of every path at times[j] (the requested record times);
 *   average     Float64Array of the time averages (1/T)∫Y dt of every path (trapezoidal rule);
 *   slope       Float64Array of the OLS slopes of Y_{k+1} on Y_k of every path;
 *   minimum     Float64Array of the minimum of every path;
 * and `shown`, the full grid paths of the first `keep` paths, with the Brownian path W that drove them.
 *
 * @param {{ paths: number, horizon: number, stepsPerUnit: number, seed: number, noise: 'rademacher'|'gaussian',
 *   gbm: { y0: number, mu: number, sigma: number }, ou: { y0: number, theta: number, m: number, sigma: number },
 *   recordTimes: number[], keep?: number }} options
 */
export function simulateEnsemble({ paths, horizon, stepsPerUnit, seed, noise, gbm, ou, recordTimes, keep = 0 }) {
  const K = Math.round(horizon * stepsPerUnit);
  const dt = 1 / stepsPerUnit;
  const recordSteps = recordTimes.map((t) => {
    const k = Math.round(t * stepsPerUnit);
    if (k < 0 || k > K || Math.abs(k * dt - t) > 1e-9) throw new RangeError(`record time ${t} is not on the grid`);
    return k;
  });
  const keys = ['gbmEuler', 'gbmExact', 'ouEuler', 'ouExact'];
  const result = { dt, steps: K, times: recordTimes, shown: [] };
  for (const key of keys) {
    result[key] = {
      at: recordSteps.map(() => new Float64Array(paths)),
      average: new Float64Array(paths),
      slope: new Float64Array(paths),
      minimum: new Float64Array(paths),
    };
  }
  const { uniform } = createRandom(seed);
  const next = incrementSource(noise, uniform, dt);
  const gA = MODELS.gbm.drift(gbm);
  const gB = MODELS.gbm.diffusion(gbm);
  const oA = MODELS.ou.drift(ou);
  const oB = MODELS.ou.diffusion(ou);
  const gDrift = (gbm.mu - 0.5 * gbm.sigma * gbm.sigma) * dt;
  const phi = Math.exp(-ou.theta * dt);
  const ouScale = (ou.sigma * Math.sqrt(-Math.expm1(-2 * ou.theta * dt) / (2 * ou.theta))) / Math.sqrt(dt);
  // Record slot of every grid step, −1 when the step is not recorded.
  const slot = new Int32Array(K + 1).fill(-1);
  recordSteps.forEach((k, j) => {
    slot[k] = j;
  });
  const P = keys.length;
  const y = new Float64Array(P);
  const prev = new Float64Array(P);
  // Running sums per process: Σy_k, Σy_{k+1}, Σy_k², Σy_k y_{k+1}, Σ(y_k + y_{k+1}), min.
  const sx = new Float64Array(P);
  const sy = new Float64Array(P);
  const sxx = new Float64Array(P);
  const sxy = new Float64Array(P);
  const trap = new Float64Array(P);
  const min = new Float64Array(P);
  const sinks = keys.map((key) => result[key]);

  for (let p = 0; p < paths; p += 1) {
    y[0] = gbm.y0;
    y[1] = gbm.y0;
    y[2] = ou.y0;
    y[3] = ou.y0;
    sx.fill(0);
    sy.fill(0);
    sxx.fill(0);
    sxy.fill(0);
    trap.fill(0);
    min.set(y);
    let logS = Math.log(gbm.y0);
    let w = 0;
    const kept = p < keep ? Object.fromEntries([...keys, 'w'].map((key) => [key, new Float64Array(K + 1)])) : null;
    if (kept) keys.forEach((key, i) => (kept[key][0] = y[i]));
    if (slot[0] >= 0) for (let i = 0; i < P; i += 1) sinks[i].at[slot[0]][p] = y[i];
    for (let k = 0; k < K; k += 1) {
      const dW = next();
      w += dW;
      logS += gDrift + gbm.sigma * dW;
      prev.set(y);
      y[0] = eulerStep(y[0], gA, gB, dt, dW);
      y[1] = Math.exp(logS);
      y[2] = eulerStep(y[2], oA, oB, dt, dW);
      y[3] = ou.m + (y[3] - ou.m) * phi + ouScale * dW;
      for (let i = 0; i < P; i += 1) {
        const a = prev[i];
        const b = y[i];
        sx[i] += a;
        sy[i] += b;
        sxx[i] += a * a;
        sxy[i] += a * b;
        trap[i] += a + b;
        if (b < min[i]) min[i] = b;
      }
      if (kept) {
        for (let i = 0; i < P; i += 1) kept[keys[i]][k + 1] = y[i];
        kept.w[k + 1] = w;
      }
      const j = slot[k + 1];
      if (j >= 0) for (let i = 0; i < P; i += 1) sinks[i].at[j][p] = y[i];
    }
    for (let i = 0; i < P; i += 1) {
      sinks[i].average[p] = (0.5 * trap[i] * dt) / horizon;
      sinks[i].slope[p] = arSlope({ sx: sx[i], sy: sy[i], sxx: sxx[i], sxy: sxy[i] }, K);
      sinks[i].minimum[p] = min[i];
    }
    if (kept) result.shown.push(kept);
  }
  return result;
}

/** The reversion rate −ln(b)/Δ implied by an autoregressive slope b (NaN when b ≤ 0). */
export const reversionRate = (slope, dt) => (slope > 0 ? -Math.log(slope) / dt : NaN);

/** Empirical quantile of type 7 (linear interpolation) of a sample. */
export function quantile(values, p) {
  const sorted = Float64Array.from(values).sort();
  const h = (sorted.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.min(lo + 1, sorted.length - 1);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

/**
 * The deterministic paths of the mean, E[Y_t], and the band of quantiles of a law on a grid of times,
 * for the figures.
 */
export function lawCurves(lawAt, times, probabilities) {
  return {
    mean: times.map((t) => ({ x: t, y: lawAt(t).mean })),
    quantiles: probabilities.map((q) => times.map((t) => ({ x: t, y: t === 0 ? lawAt(0).mean : lawAt(t).quantile(q) }))),
  };
}
