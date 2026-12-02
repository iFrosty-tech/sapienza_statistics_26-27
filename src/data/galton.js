/**
 * Galton's data on the heights of parents and their adult children (Galton,
 * 1886, Table I; the data frame Galton of the R package HistData): 928 adult
 * children of 205 families. The height of a parent is the mid-parent height,
 * the average of the father's height and 1.08 times the mother's; the heights
 * of daughters were multiplied by 1.08 in the same way. Heights are in inches
 * and are recorded by class: each value is the centre of a class one inch
 * wide, except the open end classes, which the data frame codes as 64 and 73
 * (parents, "below 64.5" and "above 72.5") and as 61.7 and 73.7 (children).
 *
 * The data set is published as a cross-classification. `counts[i][j]` is the
 * number of children of height `child[j]` with mid-parent height `parent[i]`;
 * expandCounts() of src/lib/regression.js turns it back into 928 pairs.
 */

export const GALTON = Object.freeze({
  xName: 'Mid-parent height',
  yName: 'Child height',
  unit: 'in',
  parent: Object.freeze([64, 64.5, 65.5, 66.5, 67.5, 68.5, 69.5, 70.5, 71.5, 72.5, 73]),
  child: Object.freeze([61.7, 62.2, 63.2, 64.2, 65.2, 66.2, 67.2, 68.2, 69.2, 70.2, 71.2, 72.2, 73.2, 73.7]),
  counts: Object.freeze(
    [
      [1, 0, 2, 4, 1, 2, 2, 1, 1, 0, 0, 0, 0, 0],
      [1, 1, 4, 4, 1, 5, 5, 0, 2, 0, 0, 0, 0, 0],
      [1, 0, 9, 5, 7, 11, 11, 7, 7, 5, 2, 1, 0, 0],
      [0, 3, 3, 5, 2, 17, 17, 14, 13, 4, 0, 0, 0, 0],
      [0, 3, 5, 14, 15, 36, 38, 28, 38, 19, 11, 4, 0, 0],
      [1, 0, 7, 11, 16, 25, 31, 34, 48, 21, 18, 4, 3, 0],
      [0, 0, 1, 16, 4, 17, 27, 20, 33, 25, 20, 11, 4, 5],
      [1, 0, 1, 0, 1, 1, 3, 12, 18, 14, 7, 4, 3, 3],
      [0, 0, 0, 0, 1, 3, 4, 3, 5, 10, 4, 9, 2, 2],
      [0, 0, 0, 0, 0, 0, 0, 1, 2, 1, 2, 7, 2, 4],
      [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 3, 0],
    ].map((row) => Object.freeze(row)),
  ),
});
