# Estimated one-rep max

Spec ID: 2026-12-21-one-rep-max
Status: approved

## Goal

Show users the weight they could lift once, estimated from a set (Epley formula).

## Acceptance criteria

- AC-1 [api] (Event-driven): WHEN `estimateOneRepMax(weight, reps)` is called with `reps` greater than 1, the function SHALL return `weight * (1 + reps / 30)` rounded to one decimal place.
- AC-2 [api] (Event-driven): WHEN `reps` is 1, the function SHALL return `weight` unchanged.
- AC-3 [api] (Unwanted behaviour): IF `weight` is negative or not finite, or `reps` is not a positive integer, THEN the function SHALL throw a `RangeError`.
