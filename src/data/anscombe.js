/**
 * Anscombe's quartet (Anscombe, 1973; the data frame anscombe of the R package
 * datasets): four data sets of eleven pairs with the same means, variances,
 * correlation and regression line, and entirely different structure.
 */

const X = Object.freeze([10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5]);

export const ANSCOMBE = Object.freeze([
  {
    key: 'I',
    name: 'Data set I',
    x: X,
    y: Object.freeze([8.04, 6.95, 7.58, 8.81, 8.33, 9.96, 7.24, 4.26, 10.84, 4.82, 5.68]),
  },
  {
    key: 'II',
    name: 'Data set II',
    x: X,
    y: Object.freeze([9.14, 8.14, 8.74, 8.77, 9.26, 8.1, 6.13, 3.1, 9.13, 7.26, 4.74]),
  },
  {
    key: 'III',
    name: 'Data set III',
    x: X,
    y: Object.freeze([7.46, 6.77, 12.74, 7.11, 7.84, 8.84, 6.08, 5.39, 8.15, 6.42, 5.73]),
  },
  {
    key: 'IV',
    name: 'Data set IV',
    x: Object.freeze([8, 8, 8, 8, 8, 8, 8, 19, 8, 8, 8]),
    y: Object.freeze([6.58, 5.76, 7.71, 8.84, 8.47, 7.04, 5.25, 12.5, 5.56, 7.91, 6.89]),
  },
]);
