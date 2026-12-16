<a href="https://ifrosty-tech.github.io/sapienza_statistics_26-27/"><img src=".github/readme/sheet.svg" width="100%" alt="The opening sheet of the portfolio, printed on normal probability paper: the title Statistics, homework portfolio, academic year 2026/27; the author's title block (Marco Verri, MSc in Cybersecurity, Sapienza University of Rome); and Fig. 0, a simulated normal probability plot of 40 observations whose points fall along a fitted straight line."></a>

<p align="center">
  <a href="https://ifrosty-tech.github.io/sapienza_statistics_26-27/"><b>Read the portfolio</b></a>
  &nbsp;·&nbsp;
  <a href="https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/01/">Homework 1 · Exercise 1</a>
  &nbsp;·&nbsp;
  <a href="https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/02/">Homework 1 · Exercise 2</a>
  &nbsp;·&nbsp;
  <a href="https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/03/">Homework 2</a>
  &nbsp;·&nbsp;
  <a href="https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/04/">Homework 3</a>
  &nbsp;·&nbsp;
  <a href="https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/05/">Homework 4 · Exercise 1</a>
  &nbsp;·&nbsp;
  <a href="https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/06/">Homework 4 · Exercise 2</a>
  &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
</p>

<p align="center">
  <a href="https://github.com/iFrosty-tech/sapienza_statistics_26-27/actions/workflows/deploy.yml"><img alt="Deploy status" src="https://img.shields.io/github/actions/workflow/status/iFrosty-tech/sapienza_statistics_26-27/deploy.yml?branch=main&style=flat-square&label=deploy&labelColor=1b2420"></a>
  <img alt="Node.js 24 or newer" src="https://img.shields.io/badge/node-%E2%89%A524-3a6b54?style=flat-square&labelColor=1b2420">
  <img alt="Vite 8" src="https://img.shields.io/badge/vite-8-3a6b54?style=flat-square&labelColor=1b2420">
  <img alt="Zero cryptographic dependencies" src="https://img.shields.io/badge/crypto%20dependencies-0-3a6b54?style=flat-square&labelColor=1b2420">
</p>

This repository hosts the homework portfolio for the *Statistics* course of the MSc in Cybersecurity at Sapienza University of Rome. Each assignment is published as a self-contained web page that combines a written report, typeset mathematics and interactive figures. Rather than treating cryptography as a black box, every primitive involved is implemented from its specification, validated against published test vectors, and then examined with the statistical tools developed in the course.

## Homework register

| No. | Assignment | Published | Status |
|:---:|------------|-----------|--------|
| **1.1** | **[From private key to public key: scalar multiplication on a toy elliptic curve](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/01/)**<br><sub>A private key *k* is turned into a public key *Q = kG* on the toy curve *y² = x³ + 7* over the field of 17 elements, first by repeated point addition and then by double-and-add, and the algorithm is replayed slowly on the finite lattice of the curve. The resulting points are then explored statistically on a ladder of curves up to secp256k1, the curve of Ethereum, with Keccak-256 as the hash baseline, to separate the properties a one-way function needs from those expected of a hash.</sub><br><sub>Elliptic-curve cryptography · One-way functions · Randomness testing · Ethereum</sub> | 8 Oct 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |
| **1.2** | **[From wallet seed to Ethereum address: hashing, key derivation and cryptographic primitives](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/02/)**<br><sub>The Ethereum wallet pipeline from a BIP-39 mnemonic to an EIP-55 checksummed address is implemented from the standards, checked against published test vectors, and each of its stages is tested against the statistical laws that an ideal construction would obey.</sub><br><sub>Key derivation · Hash functions · Elliptic-curve cryptography · Checksums and encodings</sub> | 9 Oct 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |
| **2** | **[Toy elliptic-curve encryption and the Caesar cipher: key spaces and statistical cryptanalysis](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/03/)**<br><sub>A hashed EC-ElGamal scheme on secp256k1 with private keys restricted to a small range is set against the Caesar cipher. The Caesar key is recovered by letter-frequency χ² and n-gram scoring, with the success rate measured as a function of ciphertext length, while the toy scheme falls to a search of its restricted key space, an attack that owes nothing to the statistics of the plaintext.</sub><br><sub>Elliptic-curve cryptography · Classical ciphers · Cryptanalysis · Statistical inference</sub> | 19 Oct 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |
| **3** | **[Random walks of penetration scores: the law of large numbers and the central limit theorem](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/04/)**<br><sub>The penetration of *n* systems by each of *m* attackers is modelled as a random walk with independent Bernoulli or Rademacher increments. Simulated trajectories of the total, average and normalised scores are set against their exact binomial laws to show the convergence in probability of the average, the three regimes of the variance under the different normalisations and the convergence of the normalised Rademacher score to the standard normal law at the Berry–Esseen rate. The number of attackers sets the precision of the simulation and the aggregate score, while the number needed for one of them to penetrate an unusually large share of the systems grows exponentially with *n*.</sub><br><sub>Random walks · Law of large numbers · Central limit theorem · Monte Carlo simulation</sub> | 27 Oct 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |
| **4.1** | **[Welford’s recurrences: the sum of squares and the variance in one pass](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/05/)**<br><sub>Welford’s recurrences for the corrected sum of squares and the sample variance are derived step by step in the manner of Knuth’s recurrence for the mean, implemented in three lines of code and read geometrically: each observation adds the area of a rectangle to the sum of squares. Measured against the exact sum of squares, computed in rational arithmetic, the textbook formula loses every digit on ill-conditioned data and can return a negative value, whereas the error of the recurrence grows only in proportion to the condition number, in agreement with the published bounds. One pass, constant memory and running estimates, rather than rounding, are what recommend it for well-conditioned scores.</sub><br><sub>Recurrence relations · Sample variance · Numerical stability · Streaming algorithms</sub> | 31 Oct 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |
| **4.2** | **[Sampling mean and variance: *m* hackers, *n* systems and scores between 0 and 10](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/06/)**<br><sub>Each of *m* hackers receives a score between 0 and 10 on each of *n* systems, under a law that extends the Bernoulli increment of homework 3 and is far from normal. Welford’s recurrences give the sampling mean and variance of every trajectory, and their averages agree with the theoretical mean and variance at every *n*, because both estimators are unbiased, while the sum of squares divided by *n* is not. The spread of both estimators across hackers falls as 1/√*n*, the number of hackers buys precision of the averages only, and the 95% *t*-interval for the mean reaches its nominal level as *n* grows, whereas the χ² interval for the variance stalls near 0.86, because it rests on normality and not on a limit theorem.</sub><br><sub>Sampling distributions · Unbiased estimation · Monte Carlo simulation · Statistical inference</sub> | 31 Oct 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |
| **5** | **[Riemann and Lebesgue integration, and the numerical computation of the normal distribution function](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/07/)**<br><sub>The integral of seven functions is computed in the two ways in which it is defined, by Riemann sums over a partition of the domain and by Lebesgue sums over the preimages of a partition of the range, and the two are compared in accuracy, rate of convergence and cost. On smooth functions the midpoint rule converges as *n*⁻² and the Lebesgue sum as *N*⁻¹, on step functions the Lebesgue sum is exact, and on 1/√*x* only the midpoint and Lebesgue sums converge; the Dirichlet and Thomae functions separate Riemann integrability from Lebesgue integrability. The standard normal distribution function, which Liouville’s theorem shows to have no elementary expression, is then computed by quadrature, series, a continued fraction and the error function, and checked against a table from the web and against a reference of 80 digits.</sub><br><sub>Riemann and Lebesgue integrals · Numerical integration · Special functions · Normal distribution</sub> | 12 Nov 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |
| **6** | **[Statistical independence: contingency tables, expected frequencies and the χ² test](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/08/)**<br><sub>The contingency table of a bivariate sample (*X*, *F*) is constructed by program from the records of the 2,201 people aboard the Titanic, with class as *X* and outcome as *F*, and its joint, marginal and conditional frequencies are computed. The frequencies expected under independence give Pearson’s χ² statistic and its p-value, confirmed by a permutation test, and Cramér’s *V* measures the strength of the association, which is set against that of sex. The two variables are statistically dependent. The page recalls what independence means in probability and in statistics, and distinguishes the association found from a causal effect of class on survival.</sub><br><sub>Contingency tables · Statistical independence · Chi-square test · Permutation tests · Association and causality</sub> | 16 Nov 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |
| **7** | **[Modes of convergence, the laws of large numbers and the central limit theorem, and Bayesian inference](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/09/)**<br><sub>The four modes of convergence of probability theory (almost sure, in probability, in mean square and in distribution) are separated by sequences whose probabilities are computed exactly and checked by simulation, and the role of each is traced in the weak and strong laws of large numbers, the central limit theorem and the consistency and asymptotic normality of estimators. The factor √*n* is derived from the additivity of the variances of independent terms and shown to fail under correlation, where the spread of a sum grows as *n* and the mean no longer converges to its expectation. Conditional probability and Bayes’ theorem are then applied to a diagnostic test and to a proportion with a beta prior, showing how the prior, the likelihood and the posterior combine, how strongly the prior matters for small samples, and how little for large ones.</sub><br><sub>Modes of convergence · Law of large numbers · Central limit theorem · Bayes’ theorem · Bayesian inference</sub> | 24 Nov 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |
| **8** | **[Correlation and regression: the two least-squares lines, r as the geometric mean of their slopes, and independence](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/10/)**<br><sub>Covariance and the correlation coefficient are defined and their properties derived, and the regression problem is solved by least squares: the normal equations give the slope *b* = *s*<sub>*xy*</sub>/*s*<sub>*x*</sub>² and the intercept *a* = ȳ − *b*x̄, which a sum-of-squares identity shows to be the unique minimum. On Galton’s table of the heights of 928 children and their parents, the data set in which regression was named, both regression lines are computed, regression towards the mean is read from their slopes, and the correlation *r* = 0.459 is verified to be the geometric mean of the two regression coefficients, an identity then confirmed on Anscombe’s quartet and on simulated samples. Independence is proved to imply uncorrelation for discrete, continuous and general variables, the converse is refuted by *Y* = *X*², and the sampling spread of *r* under independence is shown to fall as 1/√*n*.</sub><br><sub>Correlation · Linear regression · Least squares · Independence · Galton’s data</sub> | 2 Dec 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |
| **9** | **[The Poisson process, and the coefficient of determination of the regression parabola](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/11/)**<br><sub>A Poisson process of rate λ is simulated from its counts alone, by a Poisson number of sorted uniform points, and the empirical distributions of its arrival and interarrival times are compared with the exponential and Erlang laws, which are proved from the definition through the identity {*T*<sub>*k*</sub> ≤ *t*} = {*N*(*t*) ≥ *k*} and the joint density of the arrival times; 100,000 simulated waits lie at a Kolmogorov–Smirnov distance of 0.003 from the exponential law, and a Bernoulli process with slots of width *h* approaches the Poisson process at the exact distance 1 − e<sup>−λ*h*</sup>. The regression exercise of homework 8 is then repeated with a parabola. On Galton’s heights it adds 0.4 points of *R*², a curvature significant at 5% and negligible in size. *R*² of any least-squares fit with a constant is the squared correlation between the data and the fitted values, and the parabola’s coefficient equals the squared Pearson coefficient if and only if the residuals of the line are uncorrelated with *x*², the points are collinear or *x* takes two values; otherwise it exceeds it by the share given by the partial correlation of *y* and *x*² given *x*, on average 1/(*n* − 2) of the unexplained variation when the true regression is a line.</sub><br><sub>Poisson process · Exponential and Erlang laws · Kolmogorov–Smirnov test · Polynomial regression · Coefficient of determination</sub> | 8 Dec 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |
| **10** | **[Geometric Brownian motion and the Ornstein–Uhlenbeck process, the Poisson limit of the multinomial law, and Markov’s and Chebyshev’s inequalities](https://ifrosty-tech.github.io/sapienza_statistics_26-27/homework/12/)**<br><sub>The random walk of homework 3, rescaled to Brownian motion, is turned into geometric Brownian motion and into the Ornstein–Uhlenbeck process by changing the drift and the diffusion coefficient of its Euler–Maruyama update, and the exact laws of both are derived from the walk itself: the log-normal law from the logarithm of a product of steps, whose squared steps add up to *t*, and the normal law and its stationary limit from a weighted sum of steps. Driven by the same increments, 10,000 paths of each reproduce those laws and part ways: geometric Brownian motion stays positive, spreads exponentially and keeps every deviation, its mean outrunning its median, while the Ornstein–Uhlenbeck process forgets its start with a half-life of ln 2/θ, settles in a stationary band and has convergent time averages, a difference that least squares on a short path fails to detect. The multinomial counts of *n* trials with probabilities λ<sub>*i*</sub>/*n* are proved to converge to independent Poisson variables, from their probabilities and from their generating function, at a total variation distance that equals that of the binomial total, is bounded by Λ²/*n* and behaves as 0.83/*n* for Λ = 3.5. Markov’s and Chebyshev’s inequalities are proved for discrete, continuous and general laws, shown to be attained by laws on two and three points, and set against exact tails, where they are loose by an order of magnitude for the normal law yet still size a simulation from a variance alone.</sub><br><sub>Stochastic differential equations · Geometric Brownian motion · Ornstein–Uhlenbeck process · Poisson approximation · Probability inequalities</sub> | 16 Dec 2026 | <img src=".github/readme/published.svg" width="10" height="10" alt=""> Published |

## Method

| Principle | In practice |
|-----------|-------------|
| **From the standards, not from a library** | SHA-256, SHA-512, Keccak-256, RIPEMD-160, secp256k1, BIP-32, BIP-39, Base58 and EIP-55 are written from scratch in plain JavaScript. |
| **Verified against test vectors** | The primitives are checked against official test vectors by the Node.js test suite before any statistic is computed on them. |
| **Statistics in the browser** | Monte Carlo studies, goodness-of-fit tests and probability plots run client-side, with the heavy computation moved to Web Workers. |
| **Interactive figures** | Slow-motion replays of elliptic-curve arithmetic, 3D views of Keccak diffusion and an explorable hierarchical-deterministic key tree. |
| **Print-ready** | Mathematics is typeset with KaTeX at build time, and a dedicated print stylesheet turns each page into a clean paper. |

## The sheet

Every page of the site is printed on a sheet of normal probability paper, the one grid on which normally distributed data fall on a straight line. Its rulings are computed from the inverse normal distribution function, crowding towards the tails exactly as on the printed article; green belongs to the paper, red belongs to the data, and every simulated figure is labelled as simulated and states its seed. The opening image of this page is Fig. 0 of that sheet: a real probability plot of 40 simulated observations, drawn by the same code as the site and reproducible with `node .github/readme/generate.mjs`.

## Run it locally

Requirements: **Node.js 24** or newer.

```bash
npm install        # install dependencies
npm run dev        # start the development server
npm test           # run the test suite
npm run build      # produce the static site in dist/
npm run preview    # serve the production build locally
```

Every push to `main` is built and deployed to GitHub Pages by [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

## How it is built

```text
src/data/homeworks.js ─┐
partials/*.html        ├─▶ Vite + site plugin ─▶ dist/ ─▶ GitHub Pages
src/config/site.js    ─┘
```

- **`src/data/homeworks.js`** is the single source for the homepage register and the header of each assignment; the build fails if a published entry has no page, or a page has no entry.
- **`src/config/site.js`** holds the author and course details injected into every page.
- **`homework/_template/`** is the starting point for a new assignment.

<details>
<summary><b>Project structure</b></summary>

```text
.
├── homework/            # one folder per assignment (01, 02, …) plus a template
├── partials/            # shared HTML fragments: header, footer, metadata
├── public/              # static assets copied as they are
├── src/
│   ├── build/           # Vite plugin: partials, register checks, KaTeX
│   ├── config/          # site identity
│   ├── data/            # homework register and word lists
│   ├── hw01/  hw02/     # figures and interactions for each assignment
│   ├── lib/             # cryptographic primitives and statistical routines
│   └── styles/          # base, reading, print and per-homework styles
├── test/                # Node.js test suite
└── .github/
    ├── readme/          # generator and images of this page
    └── workflows/       # build and deployment to GitHub Pages
```

</details>

## Author

**Marco Verri** — software developer with five years of professional experience, currently enrolled in the MSc in Cybersecurity at Sapienza University of Rome.

This portfolio reflects the meeting point of both backgrounds: the engineering discipline of production software (tested, versioned and continuously deployed code) applied to the statistical analysis of the cryptographic building blocks that secure modern systems.

<br>

<img src=".github/readme/strip.svg" width="100%" alt="">
