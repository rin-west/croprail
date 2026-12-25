# From a protected box to CSS

A layout might fit at 4:5 and 16:9, yet fail at 1:1. The middle of the frame might be blocked, leaving space to slide the subject vertically in wide frames or horizontally in narrow ones. Testing a handful of sizes cannot establish coverage between them.

## 1. Find the clear rectangles

Every allowed position of a rectangular subject can be extended to at least one maximal empty rectangle. Its left and right edges must touch an overlay edge or the frame boundary. Enumerate pairs of these x coordinates. For each vertical strip, merge the y intervals blocked by overlays that overlap the strip horizontally. Keep the gaps, then discard rectangles contained in larger ones.

The solver allows edge contact. An overlay may overlap another overlay. Each one must have positive area. Eight overlays give at most 18 unique x coordinates.

## 2. Eliminate the pan offset

Work along one axis and use the frame length as one unit. Let the subject occupy `[l, r]` of the source image and the clear rectangle occupy `[a, b]` of the frame. Let the displayed image have length `s` and start at `u`.

The frame must be covered and the subject must stay inside the clear rectangle. Together the inequalities give

```text
max(1 - s, a - l*s) <= u <= min(0, b - r*s)
```

For a given scale, choose the midpoint of this interval. To determine which scales work, require each lower bound to be at most each upper bound.

```text
sMin = max(1, a/l, (1-b)/(1-r))
sMax = (b-a)/(r-l)
```

A zero denominator with zero numerator contributes no additional constraint. A positive numerator divided by zero makes this rectangle impossible. An empty interval also rules it out.

## 3. Reconnect width and height

Let the original image aspect ratio be `A` and the frame aspect ratio be `R`. The two axes yield limits `[x, X]` and `[y, Y]`. Measured in units of frame height, the least possible image width is `max(x*R, y*A)`. It must be no greater than `min(X*R, Y*A)`.

```text
A*y/X <= R <= A*Y/x
```

For a zoom cap `z`, also impose `max(x*R, y*A) <= z * max(R, A)`. If `y > z`, raise the lower boundary to at least `A*y/z`. If `x > z`, reduce the upper boundary to at most `A*z/x`. Intersect the results and discard empty intervals.

## 4. Pick the smallest zoom and emit rules

Each candidate has a span of feasible frame ratios and a cost equal to the maximum of a line through the origin and a constant. Between two consecutive span endpoints or line/constant crossings, the ordering of costs cannot reverse. Evaluate a midpoint, keep the least costly candidate and merge adjacent bands with the same winner. Larger clear rectangles win ties first. Check endpoints separately so isolated fits and cheaper boundary placements survive the inclusive CSS cascade.

Each band becomes an `@container` rule. Compute the image width from `cqw` and `cqh`, derive its height from the original aspect ratio, and use the two interval midpoints for the CSS offsets. When there is no fit, use a cover crop aimed at the center of the subject. The exported CSS has no resize handler.

## 5. Check against a different algorithm

The seeded [test oracle](test/geometry.test.js) assigns one of four separating directions to each overlay. For every assignment, it pairs translation bounds and solves the remaining inequalities in zoom. It never enumerates maximal empty rectangles. This exhaustive check is practical for the small randomized cases used by the tests.

The [browser check](test/browser.html) compares actual element geometry with predicted offsets and dimensions within 0.1 CSS pixels. Floating point comparisons use a tolerance, emitted coefficients are rounded and browser layout has finite precision. A fit that relies on exact edge contact may have subpixel differences in production. Leave a small safety margin when marking the subject.
