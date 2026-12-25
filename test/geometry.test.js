'use strict';
const {plan, placement, css} = require('../docs/croprail.js');
const test = require('node:test');
const assert = require('node:assert/strict');
const balloon = require('../examples/balloon.json');
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-7, a + ' != ' + b);

test('demo takes two different routes and detects a clipped center crop', () => {
  const p = plan(balloon);
  assert.deepEqual(placement(p,9/16).zone, [0,0,1,.48]);
  assert.deepEqual(placement(p,1).zone, [.62,0,1,1]);
  assert.equal(placement(p,9/16,true).cropped, true);
  assert.equal(placement(p,4).feasible, false);
  assert.equal(placement(p,1).zoom, 1);
  assert.match(css(p), /--cr-w: max\(/);
});

test('edge contacts are allowed, including singleton aspect ratios', () => {
  const p = plan({image:[3,2], subject:[0,0,1,1]});
  assert.deepEqual(p.ranges, [[1.5,1.5]]);
  assert.ok(placement(p,1.5).safe);
  assert.ok(!placement(p,1.51).feasible);
  assert.match(css(p),/min-aspect-ratio: 1.5 \/ 1/);
  assert.ok(placement(plan({image:[1,1],subject:[0,0,.5,1],overlays:[[.5,0,1,1]]}),1).safe);
});

test('complete occlusion uses a covering fallback and exposes hits', () => {
  const p = plan({...balloon,overlays:[[0,0,1,.6],[0,.4,1,1]]});
  assert.deepEqual(p.ranges, []);
  const r = placement(p,1.5);
  assert.equal(r.feasible, false);
  assert.deepEqual(r.hits, [0,1]);
  assert.ok(r.width >= 1 && r.height >= 1);
  assert.doesNotMatch(css(p), /@container/);
});

test('zoom budget, corner anchoring and disjoint bands', () => {
  const cfg = {image:[1,1],subject:[.4,.4,.6,.6],overlays:[[.45,.45,.55,.55]]};
  const p = plan({...cfg,maxZoom:1});
  assert.equal(p.ranges.length, 2);
  assert.ok(!placement(p,1).feasible);
  near(placement(plan(cfg),1).zoom, 1.375);
  assert.deepEqual(plan({...cfg, subject:[0,0,.2,.2],overlays:[[0,0,.1,.1]]}).ranges, []);
});

test('validation and input isolation', () => {
  for (const bad of [{image:[1,0]}, {image:['2',2]}, {subject:[0,0,0,.5]},
    {subject:[-1,0,1,1]}, {overlays:Array(9).fill([0,0,1,1])}, {maxZoom:NaN}, {maxZoom:.5}]) {
    assert.throws(() => plan({...balloon,...bad}), RangeError);
  }
  const x = structuredClone(balloon), p = plan(x);
  x.subject[0] = 0;
  assert.equal(p.subject[0], .59);
  assert.throws(() => placement(p,0), RangeError);
});

// Independent oracle. For each overlay, choose one of four separating
// inequalities. Eliminate translations by pairing every lower constraint
// with every upper constraint; solve the remaining inequalities for zoom.
function oracle(p, ratio) {
  const cover = [Math.max(1,p.aspect/ratio),Math.max(1,ratio/p.aspect)];
  const s = p.subject, n = p.overlays.length;
  let cheapest = Infinity;
  for (let code = 0; code < 4 ** n; code++) {
    let lo = 1, hi = p.maxZoom;
    for (let i=0; i<2; i++) {
      const start = s[i]*cover[i], end = s[i+2]*cover[i];
      const lows = [[1,-cover[i]],[0,-start]], highs = [[0,0],[1,-end]];
      p.overlays.forEach((b,k) => {
        const side = (code >> (2*k)) & 3;
        if (side === i) lows.push([b[i+2],-start]);
        if (side === i+2) highs.push([b[i],-end]);
      });
      for (const [a,b] of lows) for (const [c,d] of highs) {
        if (b === d && a > c) hi = -1;
        if (b < d) lo = Math.max(lo,(c-a)/(b-d));
        if (b > d) hi = Math.min(hi,(c-a)/(b-d));
      }
    }
    if (lo <= hi+1e-9) cheapest = Math.min(cheapest,lo);
  }
  return cheapest;
}

test('seeded cross-check of coverage, collisions, minimum zoom and interval boundaries', () => {
  let seed = 413;
  const rand = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 2**32;
  const int = n => Math.floor(rand()*n);
  function box() {
    const x = int(19), y = int(19);
    return [x/20,y/20,(x+1+int(20-x))/20,(y+1+int(20-y))/20];
  }
  let count = 0;
  for (let i=0; i<500; i++) {
    const p = plan({image:[1+int(5),1+int(5)], subject:box(),
      overlays:Array.from({length:int(4)},box), maxZoom:1+int(5)/4});
    const ratios = [1,9/16,16/9, ...Array.from({length:6},()=>.2+rand()*4),
      ...p.bands.flatMap(({lo,hi})=>[lo-1e-6,lo,(lo+hi)/2,hi,hi+1e-6])];
    for (const ratio of ratios) {
      const q = placement(p,ratio), cost = oracle(p,ratio);
      count++;
      assert.equal(q.feasible, Number.isFinite(cost), JSON.stringify({p,ratio,cost}));
      assert.equal(q.feasible, p.ranges.some(([l,r]) => ratio>=l-1e-10 && ratio<=r+1e-10));
      assert.ok(q.left <= 1e-8 && q.top <= 1e-8 && q.left+q.width >= 1-1e-8 && q.top+q.height >= 1-1e-8);
      near(q.width*ratio/q.height, p.aspect);
      if (q.feasible) {
        assert.ok(q.safe);
        near(q.zoom,cost);
      }
    }
  }
  console.log(count, 'frame comparisons');
});
