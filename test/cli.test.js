'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const path = require('node:path');

function run(...args) {
  return spawnSync(process.execPath, ['cli.js', ...args], {
    cwd:path.join(__dirname,'..'), encoding:'utf8',
    input:'{"image":[1,1],"subject":[0,0,1,1]}'
  });
}

test('stdin, default CSS and markup', () => {
  assert.match(run('-').stdout, /@container croprail/);
  assert.match(run('examples/balloon.json','html').stdout, /zone-1/);
  assert.deepEqual(JSON.parse(run('-','ranges').stdout).ranges, [[1,1]]);
});
test('CI: distinguish infeasible frames from invalid input', () => {
  assert.equal(run('examples/balloon.json','check','9:16','16:9','.8').status, 0);
  const r = run('-','check','1','2:1');
  assert.equal(r.status, 1);
  assert.equal(JSON.parse(r.stdout).frames[1].feasible, false);
  for (const bad of ['0','1:0','2:3:4','-1','1x']) assert.equal(run('-','check',bad).status, 2);
  assert.equal(run('-','check').status, 2);
  assert.equal(run('-','unknown').status, 2);
});

test('portable studio embeds all local scripts, styles and images', t => {
  const fs = require('node:fs');
  const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'croprail-'));
  const file = path.join(temp,'studio.html');
  t.after(() => {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(temp);
  });
  const r = spawnSync(process.execPath,[path.join(__dirname,'..','build.js'),file]);
  assert.equal(r.status, 0);
  const doc = fs.readFileSync(file,'utf8');
  const html = doc.split('<script>')[0];
  assert.doesNotMatch(html, /(?:src|href)="(?!data:|#|https:\/\/github.com\/)/);
  assert.equal(html.match(/data:image\/svg\+xml;base64,/g).length,3);
  assert.doesNotMatch(doc, /'alpine\.svg'/);
  assert.doesNotThrow(() => new (require('node:vm').Script)(doc.split('<script>')[1].split('</script>')[0]));
});
