#!/usr/bin/env node
'use strict';
const {readFileSync} = require('node:fs');
const {plan, placement, css, html} = require('./docs/croprail.js');

const usage = `CropRail
  node cli.js <recipe.json | -> [css | html | ranges]
  node cli.js <recipe.json | -> check 9:16 1 16:9 ...
check exits 1 if any requested frame is infeasible. Invalid input exits 2.
`;

function ratio(text) {
  const parts = text.split(':');
  if (parts.length > 2 || !parts.every(x => /^(?:\d+\.?\d*|\.\d+)$/.test(x) && +x > 0 && Number.isFinite(+x))) {
    throw new Error('Invalid ratio: ' + text);
  }
  return Number(parts[0]) / Number(parts[1] || 1);
}

function main([file, mode='css', ...args]) {
  if (file === '--help' || file === '-h') return process.stdout.write(usage);
  if (!file || (mode === 'check' ? !args.length : args.length || !['css','html','ranges'].includes(mode))) {
    throw new Error(usage);
  }
  const p = plan(JSON.parse(readFileSync(file === '-' ? 0 : file, 'utf8').replace(/^\uFEFF/, '')));
  if (mode === 'css' || mode === 'html') return process.stdout.write(mode === 'css' ? css(p) : html(p));
  const report = {ranges: p.ranges};
  if (mode === 'check') {
    report.frames = args.map(frame => ({frame, ...placement(p, ratio(frame))}));
    if (report.frames.some(f => !f.feasible)) process.exitCode = 1;
  }
  console.log(JSON.stringify(report, null, 2));
}

try { main(process.argv.slice(2)); }
catch (error) { console.error(error.message); process.exitCode = 2; }
