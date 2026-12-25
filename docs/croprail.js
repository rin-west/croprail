// CropRail • geometry + CSS compiler. No DOM or file access.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CropRail = factory();
})(globalThis, () => {
  'use strict';
  const EPS = 1e-11;
  const unique = values => [...new Set(values)].sort((a, b) => a - b);
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const area = ([l, t, r, b]) => (r - l) * (b - t);
  const mid = (a, b) => (a + b) / 2;
  const num = n => String(+n.toFixed(10));
  const pct = n => num(100 * n) + '%';

  function rect(value) {
    if (!Array.isArray(value) || value.length !== 4 ||
        !Array.from(value).every(n => Number.isFinite(n) && n >= 0 && n <= 1) ||
        value[0] >= value[2] || value[1] >= value[3]) {
      throw new RangeError('Expected [left, top, right, bottom] with positive area inside [0,1]');
    }
    return value.slice();
  }

  // Every clear subject rectangle extends to a maximal empty rectangle.
  // Its vertical sides either touch a box edge or the boundary of the frame.
  function clearances(boxes) {
    const xs = unique([0, 1, ...boxes.flatMap(b => [b[0], b[2]])]);
    const out = [];
    for (const l of xs) for (const r of xs) {
      if (l >= r) continue;
      const blocked = boxes.filter(b => b[0] < r && b[2] > l).sort((a,b) => a[1] - b[1]);
      let y = 0;
      for (const box of blocked) {
        if (box[1] > y) out.push([l, y, r, box[1]]);
        y = Math.max(y, box[3]);
      }
      if (y < 1) out.push([l, y, r, 1]);
    }
    return out.filter(([l,t,r,b]) => !out.some(([x,y,u,v]) =>
      x <= l && y <= t && u >= r && v >= b && (x < l || y < t || u > r || v > b)
    )).sort((a,b) => area(b) - area(a));
  }

  // For one axis, the allowed positions of the leading image edge are
  // [1 - size, 0] intersect [a - size*l, b - size*r] in frame units.
  const divide = (n, d) => d ? n / d : n ? Infinity : 0;
  function limits(l, r, a, b) {
    return [Math.max(1, divide(a, l), divide(1 - b, 1 - r)), (b - a) / (r - l)];
  }

  function candidate(s, zone, aspect, cap) {
    const [x, xmax] = limits(s[0], s[2], zone[0], zone[2]);
    const [y, ymax] = limits(s[1], s[3], zone[1], zone[3]);
    if (x > xmax + EPS || y > ymax + EPS) return null;
    // Rendered width = max(x * frameWidth, y * aspect * frameHeight).
    const lo = Math.max(aspect * y / xmax, y > cap + EPS ? aspect * y / cap : 0);
    const hi = Math.min(aspect * ymax / x, x > cap + EPS ? aspect * cap / x : Infinity);
    if (lo > hi + EPS) return null;
    return { zone, x, y, lo: Math.min(lo, hi), hi };
  }

  function best(p, ratio) {
    let selected = null, cost = Infinity;
    for (const c of p.candidates) {
      if (ratio < c.lo - EPS || ratio > c.hi + EPS) continue;
      const width = Math.max(c.x * ratio, c.y * p.aspect);
      if (width < cost - EPS) { selected = c; cost = width; }
    }
    return selected;
  }

  // Two max(line, constant) cost functions can swap order only where
  // one line meets one constant. Partition there and at feasibility edges.
  function envelope(p) {
    const points = [];
    for (const a of p.candidates) {
      points.push(a.lo, a.hi);
      for (const b of p.candidates) {
        const cross = a.y * p.aspect / b.x;
        if (cross > Math.max(a.lo, b.lo) && cross < Math.min(a.hi, b.hi)) points.push(cross);
      }
    }
    const edges = unique(points), bands = [], singletons = [];
    for (let i = 0; i < edges.length; i++) {
      const lo = edges[i], hi = edges[i+1];
      const prev = bands.at(-1);
      const c = hi === undefined ? null : best(p, mid(lo, hi));
      const left = prev?.hi === lo ? prev.candidate : null;
      const at = best(p, lo);
      // The CSS cascade prefers a band beginning here. Override it if a
      // cheaper solution ends exactly here, or this is an isolated ratio.
      if (at && at !== (c || left)) singletons.push({lo, hi:lo, candidate:at});
      if (!c) continue;
      if (c === left) prev.hi = hi;
      else bands.push({lo, hi, candidate:c});
    }
    return bands.concat(singletons);
  }

  function plan({image, subject, overlays = [], maxZoom = 1.5}) {
    if (!Array.isArray(image) || image.length !== 2 ||
        !Array.from(image).every(n => Number.isFinite(n) && n > 0 && n <= 1e7 && n >= 1)) {
      throw new RangeError('Expected positive image dimensions in [1, 10000000]');
    }
    if (!Number.isFinite(maxZoom) || maxZoom < 1 || maxZoom > 10) throw new RangeError('maxZoom must be in [1,10]');
    if (!Array.isArray(overlays) || overlays.length > 8) throw new RangeError('Expected 0–8 overlays');
    const s = rect(subject), boxes = Array.from(overlays, rect);
    const aspect = image[0] / image[1];
    const candidates = clearances(boxes).map(z => candidate(s, z, aspect, maxZoom)).filter(Boolean);
    const p = {image:image.slice(), subject:s, overlays:boxes, aspect, maxZoom, candidates};
    p.bands = envelope(p);
    p.ranges = [];
    for (const {lo, hi} of [...p.bands].sort((a,b) => a.lo - b.lo)) {
      const last = p.ranges.at(-1);
      if (last && lo <= last[1] + EPS) last[1] = Math.max(last[1], hi);
      else p.ranges.push([lo, hi]);
    }
    return p;
  }

  // Later rules win for inclusive CSS queries sharing an endpoint.
  function placement(p, ratio, center = false) {
    if (!Number.isFinite(ratio) || ratio <= 0) throw new RangeError('Expected a positive frame aspect ratio');
    let c = null;
    for (const band of p.bands) if (band.lo - EPS <= ratio && ratio <= band.hi + EPS) c = band.candidate;
    const s = p.subject;
    const width = center || !c ? Math.max(1, p.aspect / ratio) : Math.max(c.x, c.y * p.aspect / ratio);
    const height = width * ratio / p.aspect;
    function offset(size, i) {
      if (center) return (1 - size) / 2;
      if (!c) return clamp(.5 - size * mid(s[i], s[i+2]), 1 - size, 0);
      return mid(Math.max(1 - size, c.zone[i] - size*s[i]), Math.min(0, c.zone[i+2] - size*s[i+2]));
    }
    const left = offset(width, 0), top = offset(height, 1);
    const box = [left + width*s[0], top + height*s[1], left + width*s[2], top + height*s[3]];
    const cropped = box[0] < -EPS || box[1] < -EPS || box[2] > 1 + EPS || box[3] > 1 + EPS;
    const hits = p.overlays.flatMap(([x,y,u,v], i) =>
      Math.min(u,box[2]) > Math.max(x,box[0]) + EPS && Math.min(v,box[3]) > Math.max(y,box[1]) + EPS ? [i] : []);
    return {left, top, width, height, box, cropped, hits, safe:!cropped && !hits.length,
      feasible:!!c, zone:center ? null : c?.zone || null, zoom:width / Math.max(1, p.aspect / ratio)};
  }

  function css(p) {
    const s = p.subject;
    const axis = (i, zone) => {
      const unit = i ? 'cqh' : 'cqw', size = i ? 'var(--cr-h)' : 'var(--cr-w)';
      const edge = (k, a) => num(a*100) + unit + ' - ' + size + ' * ' + num(s[k]);
      if (!zone) return `clamp(100${unit} - ${size}, 50${unit} - ${size} * ${num(mid(s[i], s[i+2]))}, 0px)`;
      const low = `max(100${unit} - ${size}, ${edge(i,zone[i])})`;
      const high = `min(0px, ${edge(i+2,zone[i+2])})`;
      return `calc((${low} + ${high}) / 2)`;
    };
    const rules = (c, pad) => [
      `--cr-w: max(${num(100*c.x)}cqw, ${num(100*c.y*p.aspect)}cqh);`,
      `left: ${axis(0, c.zone)};`,
      `top: ${axis(1, c.zone)};`
    ].map(x => pad + x).join('\n');
    const selector = '.croprail > img';
    const parts = [`/* CropRail | Give the frame a width and height. Zero padding. */
.croprail {
  position: relative;
  container: croprail / size;
  overflow: hidden;
}

${selector} {
  position: absolute;
  display: block;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

@supports (width: 1cqw) and (container-type: size) {
  /* Best-effort cover outside the feasible ranges. */
  ${selector} {
    --cr-h: calc(var(--cr-w) / ${num(p.aspect)});
    width: var(--cr-w);
    height: var(--cr-h);
    object-fit: fill;
${rules({x:1,y:1},'    ')}
  }
}`];
    for (const {lo, hi, candidate:c} of p.bands) {
      parts.push(`@container croprail (min-aspect-ratio: ${num(lo)} / 1) and (max-aspect-ratio: ${num(hi)} / 1) {
  ${selector} {
${rules(c,'    ')}
  }
}`);
    }
    p.overlays.forEach(([l,t,r,b], i) => parts.push(`.croprail > .zone-${i+1} {
  position: absolute;
  overflow: hidden;
  left: ${pct(l)};
  top: ${pct(t)};
  width: ${pct(r-l)};
  height: ${pct(b-t)};
}`));
    return parts.join('\n\n') + '\n';
  }

  function html(p) {
    return ['<div class="croprail" style="width:100%; height:clamp(240px, 40vw, 600px)">',
      '  <img src="photo.jpg" alt="">',
      ...p.overlays.map((_, i) => `  <div class="zone-${i+1}"><!-- Overlay ${i+1} --></div>`),
      '</div>'].join('\n') + '\n';
  }

  return {plan, placement, css, html};
});
