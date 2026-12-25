'use strict';
// Create a portable studio with all scripts, styles and artwork embedded.
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, 'docs', file), 'utf8');
const svg = file => 'data:image/svg+xml;base64,' + Buffer.from(read(file)).toString('base64');
const artwork = svg('alpine.svg');
const program = read('croprail.js') + '\n' + read('studio.js').replace("'alpine.svg'", 'document.getElementById("original").getAttribute("data-demo")');
const html = read('index.html')
  .replace('<link rel="stylesheet" href="studio.css">', () => '<style>' + read('studio.css') + '</style>')
  .replace(/<script defer .*?<\/script>/g, '')
  .replace('href="mark.svg"', 'href="' + svg('mark.svg') + '"')
  .replace('id="original" src="alpine.svg"', 'id="original" data-demo="' + artwork + '"')
  .replace('id="render" src="alpine.svg"', 'id="render"')
  .replace('</body>', () => '<script>\n' + program + '\n</script>\n</body>');
fs.writeFileSync(process.argv[2] || 'CropRail.html', html);
