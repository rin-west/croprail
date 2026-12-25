'use strict';
const $ = id => document.getElementById(id);
const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x));
const pc = n => n * 100 + '%';
const words = {
  guide:['Guide','指南'], title:['Responsive crop studio','响应式裁剪工作台'],
  subtitle:['Keep your subject visible and clear of text at every possible ratio.','框出主体和文字区域，找出能让两者互不遮挡的画幅比例。'],
  reset:['Reset demo','恢复示例'], export:['Export CSS','导出 CSS'], source:['Subject','框选主体'],
  image:['Open image','打开图片'], draw:['Drag to mark or resize the subject','拖动框选主体或调整大小'],
  layout:['Layout','布局预览'], center:['Center','居中'], add:['Add overlay','添加遮挡区'],
  remove:['Remove','移除'], guides:['Guides','辅助线'], range:['Aspect ratio','宽高比'],
  play:['Sweep','扫描'], stop:['Pause','暂停'], limit:['Zoom cap','放大上限'], done:['Got it','知道了'],
  privacy:['Your image stays in this browser.','图片仅在当前浏览器内处理。'], exportTitle:['Use this crop','使用裁剪方案'],
  help:['Use both snippets. Replace photo.jpg and size the frame. Outside the green intervals, the image still covers the frame but may overlap or clip.','配合使用 CSS 和 HTML，替换 photo.jpg 并设置容器尺寸。绿色区间外图片仍会铺满容器，但主体可能被遮挡或裁切。'],
  download:['Download','下载'], copy:['Copy','复制'], copied:['Copied ✓','已复制 ✓'],
  guideHead:['Using CropRail','使用指南'],
  tip1:['Open or drop a JPG, PNG, WebP or AVIF. Drag on the source to outline the whole subject. Include a little breathing room.','打开或拖入 JPG、PNG、WebP 或 AVIF 图片。在原图上框出完整主体，建议留一点余量。'],
  tip2:['In Layout, drag the headline or resize its corners. It represents the space reserved for your own content. Add up to eight rectangles.','在布局区拖动标题框或调整四角，为实际文字和按钮预留空间。最多可添加八个矩形。'],
  tip3:['Sweep the ratio or type width ÷ height. Green means a crop fits. Stripes mean the subject cannot fit under the current rules. Zoom is relative to the smallest image that covers the frame.','扫描比例或输入宽度除以高度。绿色代表有解，斜纹代表当前条件下无解。放大倍数以刚好铺满容器为基准。'],
  tip4:['Export always uses the CropRail solution. Fill the HTML zones with your content. To resume, open the same image, then drop your saved JSON anywhere on the studio.','导出始终使用 CropRail 的计算结果。把你的内容放入 HTML 对应的空白区域。要恢复布局，先打开同一张图，再拖入保存的 JSON。'],
  invalid:['Invalid recipe or different image dimensions. Open the matching image first.','配置无效或图片尺寸不同，请先打开对应图片。'],
  restored:['Layout restored','已恢复布局'],
  keys:['Keyboard: Tab to a box. Arrows move it, Shift + arrows resize its bottom-right corner. Delete removes a selected overlay.','键盘操作：Tab 聚焦，方向键移动，Shift 加方向键调整右下角。Delete 删除选中的遮挡区。'],
  label:['Subject','主体'], overlay:['Overlay','遮挡区'], clear:['Clear','无遮挡'], hit:['Overlapping','有遮挡'],
  cropped:['Clipped','被裁切'], none:['No fit','无解'], intervals:['Fits','可用区间'], empty:['No valid ratios','无可用比例'],
  advice:['Try a smaller overlay, a higher zoom cap or a different frame. Export uses a best-effort cover here.','可缩小遮挡区、提高放大上限或更改比例。此处导出将优先铺满画面。'],
  compare:['This is the center crop. Select CropRail to see the solution.','这是普通居中裁剪，切换到 CropRail 查看解决方案。'],
  fileError:['Choose a valid JPG, PNG, WebP or AVIF image.','请选择有效的 JPG、PNG、WebP 或 AVIF 图片。'],
  rangeLabel:['Frame aspect ratio','容器宽高比'], close:['Close','关闭'], codeFail:['Select the code to copy it.','请选择代码后手动复制。']
};
let zh = location.hash === '#zh' || (!location.hash && navigator.language.startsWith('zh'));
const t = key => words[key][zh ? 1 : 0];
const demo = {image:[1600,1000], subject:[.59,.17,.77,.555], overlays:[[.05,.48,.62,.86]], maxZoom:1.5};
let recipe, plan, active, ratio, center, drag, animation, url, timer, view = 'css', loadId = 0;
const minRatio = .25, maxRatio = 5;
const logPos = n => Math.log(n/minRatio)/Math.log(maxRatio/minRatio);
const fromPos = n => minRatio * (maxRatio/minRatio)**n;
const presets = [[1,3],[9,16],[4,5],[1,1],[4,3],[16,9],[21,9],[3,1],[4,1]];

function notice(text) {
  $('notice').textContent = text;
  $('notice').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => $('notice').hidden = true, 3000);
}
function language() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  document.title = 'CropRail · ' + t('title');
  $('lang').textContent = zh ? 'EN' : '中文';
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-close]')) el.setAttribute('aria-label',t('close'));
  $('original').alt = t('source');
  $('render').alt = t('layout');
  $('subject').dataset.label = t('label');
  $('subject').setAttribute('aria-label', t('label'));
  $('scrub').setAttribute('aria-label',t('rangeLabel'));
  $('ratio').setAttribute('aria-label',t('rangeLabel'));
  rebuildZones();
  solve();
}
function box(el,[l,y,r,b]) {
  Object.assign(el.style,{left:pc(l),top:pc(y),width:pc(r-l),height:pc(b-y)});
}
function fit(el, stage, ar) {
  const w = Math.min(stage.clientWidth, stage.clientHeight * ar);
  el.style.width = w + 'px';
  el.style.height = w / ar + 'px';
}
function paint() {
  const c = CropRail.placement(plan,ratio,center);
  fit($('source'),$('sourceStage'),plan.aspect);
  fit($('frame'),$('previewStage'),ratio);
  box($('subject'), recipe.subject);
  $('subject').classList.toggle('low',recipe.subject[1] < .115);
  [...$('zones').children].forEach((el,i) => {
    box(el,recipe.overlays[i]);
    el.classList.toggle('active', i === active);
  });
  box($('render'),[c.left,c.top,c.left+c.width,c.top+c.height]);
  box($('outline'),c.box);
  $('outline').classList.toggle('bad',!c.safe);
  $('center').setAttribute('aria-pressed',String(center));
  $('smart').setAttribute('aria-pressed',String(!center));
  $('frame').classList.toggle('clean',!$('guides').checked);
  $('scrub').value = Math.round(logPos(ratio)*10000);
  $('scrub').setAttribute('aria-valuetext', ratio.toFixed(3) + ' : 1');
  if (document.activeElement !== $('ratio')) $('ratio').value = +ratio.toFixed(3);
  for (const el of $('ticks').children) el.classList.toggle('active',Math.abs(el.dataset.ratio-ratio)<.002);
  const status = c.safe ? 'clear' : !center ? 'none' : c.cropped ? 'cropped' : 'hit';
  $('status').textContent = (c.safe ? '✓ ' : '⚠ ') + t(status);
  $('status').classList.toggle('bad',!c.safe);
  $('zoom').textContent = c.zoom.toFixed(2)+'×';
  $('advice').hidden = c.safe;
  $('advice').textContent = t(c.feasible && center ? 'compare' : 'advice');
}

function solve() {
  plan = CropRail.plan(recipe);
  $('track').replaceChildren();
  for (const {lo, hi} of plan.bands) {
    if (hi < minRatio || lo > maxRatio) continue;
    const part = document.createElement('i');
    part.style.left = pc(clamp(logPos(lo)));
    part.style.width = pc(clamp(logPos(hi))-clamp(logPos(lo)));
    part.style.minWidth = '1px';
    $('track').append(part);
  }
  $('ranges').textContent = !plan.ranges.length ? t('empty') :
    t('intervals') + ' ≈ ' + plan.ranges.map(([l,h]) => l.toFixed(3)+'–'+h.toFixed(3)).join('  /  ');
  $('limit').value = String(recipe.maxZoom);
  $('size').textContent = recipe.image.join(' × ');
  $('remove').disabled = active < 0;
  $('add').disabled = recipe.overlays.length >= 8;
  paint();
}
function setRatio(n) {
  pause();
  ratio = clamp(n,minRatio,maxRatio);
  paint();
}
function pause() {
  if (animation) cancelAnimationFrame(animation);
  animation = 0;
  $('playText').textContent = t('play');
  $('playIcon').textContent = '▶';
}
$('play').onclick = () => {
  if (animation) return pause();
  $('playText').textContent = t('stop');
  $('playIcon').textContent = 'Ⅱ';
  const start = performance.now(), origin = logPos(ratio);
  function tick(time) {
    const pos = (origin + Math.max(0,time-start)/8200) % 2;
    ratio = fromPos(1-Math.abs(1-pos));
    paint();
    animation = requestAnimationFrame(tick);
  }
  animation = requestAnimationFrame(tick);
};
for (const [w,h] of presets) {
  const button = document.createElement('button');
  button.textContent = w+':'+h;
  button.style.left = pc(logPos(w/h));
  button.dataset.ratio = w/h;
  if ([4/5,4/3,21/9,4].includes(w/h)) button.className='minor';
  button.onclick = () => setRatio(w/h);
  $('ticks').append(button);
}
$('scrub').oninput = e => setRatio(fromPos(+e.target.value/10000));
$('ratio').onfocus = pause;
$('ratio').onchange = e => {
  setRatio(e.target.value ? +e.target.value : ratio);
  e.target.value = +ratio.toFixed(3);
};
$('ratio').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('limit').onchange = e => { recipe.maxZoom = +e.target.value; solve(); };
$('center').onclick = () => { center = true; paint(); };
$('smart').onclick = () => { center = false; paint(); };
$('guides').onchange = paint;
$('lang').onclick = () => { zh = !zh; pause(); language(); };

function attach(el,i) {
  for (const handle of ['nw','ne','sw','se']) {
    const grip = document.createElement('span');
    grip.className = 'grip '+handle;
    grip.dataset.handle = handle;
    el.append(grip);
  }
  el.onfocus = () => { if(i>=0){ active = i; $('remove').disabled = false; paint(); } };
  el.onpointerdown = e => {
    e.stopPropagation();
    start(e,i,e.target.dataset.handle || 'move');
  };
  el.onkeydown = e => {
    if (i>=0 && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); remove(); return; }
    const delta = {ArrowLeft:[-.01,0], ArrowRight:[.01,0], ArrowDown:[0,.01], ArrowUp:[0,-.01]}[e.key];
    if (!delta) return;
    e.preventDefault();
    pause();
    change(i,i<0?recipe.subject:recipe.overlays[i],e.shiftKey?'se':'move',...delta);
  };
}
function rebuildZones() {
  $('zones').replaceChildren();
  recipe.overlays.forEach((_,i) => {
    const el = document.createElement('div');
    el.className = 'editbox zone' + (i ? ' extra' : '');
    el.tabIndex = 0;
    el.setAttribute('aria-label',t('overlay')+' '+(i+1));
    el.innerHTML = '<div class="copyArea">' + (i ? '<b>'+String(i+1).padStart(2,'0')+'</b>' :
      '<b>FIELD NOTES &nbsp; / &nbsp; 08</b><em>Higher<br>ground.</em>') + '</div>';
    attach(el,i);
    $('zones').append(el);
  });
}
function start(e,i,mode) {
  if (e.button !== 0 || drag) return;
  pause();
  if (i>=0) active = i;
  const stage = i<0 ? $('source') : $('frame');
  const rect = stage.getBoundingClientRect();
  const x = (e.clientX-rect.left)/rect.width, y = (e.clientY-rect.top)/rect.height;
  drag = {i,mode,x,y,rect,id:e.pointerId,initial:i<0 ? recipe.subject : recipe.overlays[i]};
  stage.setPointerCapture(e.pointerId);
  paint();
}
function change(i,initial,mode,dx,dy) {
  let [l,y,r,b] = initial;
  const min = .025;
  if (mode === 'move') {
    dx = clamp(dx,-l,1-r); dy = clamp(dy,-y,1-b);
    l+=dx; r+=dx; y+=dy; b+=dy;
  } else if (mode === 'draw') {
    const {x,y:u} = drag;
    if (Math.abs(dx)<min || Math.abs(dy)<min) return;
    l = Math.min(x,x+dx); r = Math.max(x,x+dx); y = Math.min(u,u+dy); b = Math.max(u,u+dy);
  } else {
    if (mode.includes('w')) l=clamp(l+dx,0,r-min);
    if (mode.includes('e')) r=clamp(r+dx,l+min,1);
    if (mode.includes('n')) y=clamp(y+dy,0,b-min);
    if (mode.includes('s')) b=clamp(b+dy,y+min,1);
  }
  const next = [l,y,r,b].map(x=>+clamp(x).toFixed(5));
  if (next[2]-next[0]<min-1e-6 || next[3]-next[1]<min-1e-6) return;
  if (i<0) recipe.subject = next;
  else recipe.overlays[i] = next;
  solve();
}
$('source').onpointerdown = e => start(e,-1,'draw');
window.onpointermove = e => {
  if (!drag || e.pointerId !== drag.id) return;
  const {rect,x,y,i,mode,initial} = drag;
  change(i,initial,mode,(e.clientX-rect.left)/rect.width-x,(e.clientY-rect.top)/rect.height-y);
};
window.onpointerup = window.onpointercancel = e => { if (drag?.id === e.pointerId) drag = null; };
function remove() {
  if (active < 0) return;
  recipe.overlays.splice(active,1);
  active = Math.min(active,recipe.overlays.length-1);
  rebuildZones();
  solve();
}
$('remove').onclick = remove;
$('add').onclick = () => {
  if (recipe.overlays.length >= 8) return;
  pause();
  $('guides').checked = true;
  active = recipe.overlays.length;
  const left = .05+(active%3)*.32, top = .05+Math.floor(active/3)*.2;
  recipe.overlays.push(active ? [left,top,left+.25,top+.15] : demo.overlays[0].slice());
  rebuildZones();
  solve();
  $('zones').lastElementChild.focus({preventScroll:true});
};

function source(src) {
  if (url) URL.revokeObjectURL(url);
  url = src;
  $('original').src = $('render').src = src || 'alpine.svg';
}
function reset() {
  loadId++;
  pause();
  recipe = structuredClone(demo);
  ratio = 1;
  center = false;
  active = 0;
  $('guides').checked = true;
  source(null);
  language();
}
async function openImage(file) {
  if (!file || !/^image\/(jpeg|png|webp|avif)$/i.test(file.type)) return notice(t('fileError'));
  const id = ++loadId;
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try { await img.decode(); }
  catch {
    URL.revokeObjectURL(img.src);
    return notice(t('fileError'));
  }
  if (id !== loadId) return URL.revokeObjectURL(img.src);
  pause();
  source(img.src);
  recipe.image = [img.naturalWidth,img.naturalHeight];
  recipe.subject = [.35,.25,.65,.75];
  center = false;
  $('guides').checked = true;
  solve();
}
$('choose').onclick = () => $('file').click();
$('file').onchange = e => { if (e.target.files[0]) openImage(e.target.files[0]); e.target.value = ''; };
window.ondragover = e => e.preventDefault();
window.ondrop = async e => {
  e.preventDefault();
  const file = e.dataTransfer.files[0];
  if (!file || document.querySelector('dialog[open]')) return;
  if (!/\.json$/i.test(file.name)) return openImage(file);
  const id = ++loadId;
  try {
    if (file.size > 65536) throw new Error();
    const restored = CropRail.plan(JSON.parse(await file.text()));
    if (id !== loadId) return;
    const {image,subject,overlays,maxZoom} = restored;
    if (image.some((n,i) => n !== recipe.image[i])) throw new Error();
    pause();
    if (![...$('limit').options].some(o => +o.value === maxZoom)) {
      $('limit').add(new Option(maxZoom+'×',String(maxZoom)));
    }
    recipe = {image,subject,overlays,maxZoom};
    active = overlays.length-1;
    center = false;
    $('guides').checked = true;
    rebuildZones();
    solve();
    notice(t('restored'));
  } catch { notice(t('invalid')); }
};
$('resetBtn').onclick = reset;

function showCode(mode) {
  view = mode;
  for (const el of $('tabs').children) el.setAttribute('aria-pressed',String(el.dataset.view === mode));
  $('output').textContent = mode === 'json' ? JSON.stringify(recipe,null,2)+'\n' : CropRail[mode](plan);
  $('output').parentElement.scrollTop = 0;
  $('output').parentElement.scrollLeft = 0;
  $('copyBtn').querySelector('span').textContent = t('copy');
}
for (const el of $('tabs').children) el.onclick = () => showCode(el.dataset.view);
for (const el of document.querySelectorAll('[data-close]')) el.onclick = () => el.closest('dialog').close();
$('exportBtn').onclick = () => { pause(); showCode('css'); $('exportDialog').showModal(); };
$('guideBtn').onclick = () => { pause(); $('guide').showModal(); };
$('save').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([$('output').textContent],{type:'text/plain;charset=utf-8'}));
  a.download = 'croprail.' + view;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
$('copyBtn').onclick = async () => {
  const label = $('copyBtn').querySelector('span');
  try {
    await navigator.clipboard.writeText($('output').textContent);
    label.textContent = t('copied');
  } catch {
    const range = document.createRange();
    range.selectNodeContents($('output'));
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    label.textContent = t('codeFail');
  }
  setTimeout(()=>label.textContent=t('copy'),2000);
};

attach($('subject'),-1);
reset();
const observer = new ResizeObserver(paint);
observer.observe($('sourceStage'));
observer.observe($('previewStage'));
