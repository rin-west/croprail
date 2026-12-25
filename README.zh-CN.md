# CropRail · 响应式裁剪工作台

**同一张图用在手机封面和网页横幅上，怎样让主体既不被裁掉，也不被标题挡住？**

[**打开中文工作台 →**](https://rin-west.github.io/croprail/#zh) · [English](README.md) · [算法说明](GEOMETRY.md) · [下载离线版](https://github.com/rin-west/croprail/releases)

[![竖屏对比图。普通居中裁剪切掉了半个气球，CropRail 把它完整放在标题上方。](examples/comparison.svg)](https://rin-west.github.io/croprail/#zh)

打开示例，点 **9:16**，在「居中」和「CropRail」之间切换。换到 **16:9**，气球会从标题上方移到右侧。再把标题框拖到正中间，看看绿色区间如何变化。

CropRail 根据你框出的主体、最多 8 个遮挡区和放大上限，算出所有可行的画框宽高比。每个比例都优先选择额外放大最少的构图。导出的是 CSS 容器查询，使用这些样式的网页无需运行 JavaScript。

## 用自己的图片试试

1. 打开[在线版](https://rin-west.github.io/croprail/#zh)，或在本地双击 `docs/index.html`。拖入 JPG、PNG、WebP 或 AVIF。图片只在本地浏览器中处理。
2. 在原图上框住完整主体，四周稍留余量。拖动预览里的标题框，为实际文字留出空间。还可以给按钮、角标添加遮挡区。
3. 拖动宽高比滑轨或点击「扫描」。绿色表示能同时满足所有条件，斜纹表示无解。可以移动文字区或调整放大上限。
4. 点击「导出 CSS」，配合使用 CSS 和 HTML 两段代码。替换 `photo.jpg`，填写合适的 `alt`，设置容器尺寸，把真实文案放进对应区域。演示标题仅供定位。

想以后继续编辑，可以下载 **JSON**。重新打开同一张照片后，把 JSON 拖到工作台即可恢复。配置里仅含尺寸、矩形坐标和放大上限。恢复时会检查图片尺寸。

## 在构建时检查画幅

需要 Node.js 18 或更新版本，无需安装依赖。

```sh
git clone https://github.com/rin-west/croprail.git
cd croprail
node cli.js examples/balloon.json ranges
node cli.js examples/balloon.json check 9:16 1:1 16:9
node cli.js examples/balloon.json css > hero.css
node cli.js examples/balloon.json html > hero.html
```

示例可用的宽高比约为 **0.337 至 3.955**，所以 4:1 横幅会超出范围。试试 `node cli.js examples/balloon.json check 4:1`。检查通过返回 0，有任一比例无解返回 1，输入无效返回 2。文件名写成 `-` 可从标准输入读取。

### JavaScript 接口

```js
const { plan, placement, css, html } = require('./docs/croprail.js')
const layout = plan(require('./examples/balloon.json'))
console.log(layout.ranges)
console.log(placement(layout, 9 / 16).zoom)  // 约 1.169
console.log(placement(layout, 4).feasible)   // false
const stylesheet = css(layout)
const markup = html(layout)
```

矩形按 **[左，上，右，下]** 表示，所有坐标都在 0 到 1 之间。主体相对于原图，遮挡区相对于最终容器。图片刚好铺满容器时的放大倍数为 1。配置文件的上限可设为 1 到 10，默认值为 1.5。

## 实际使用时的限制

- 只保护一个矩形。多人合照可以把几张脸框在一起。遮挡区按固定比例定位，文字换行、字号和对比度需在实际网页检查。
- 容器要有明确宽高且内边距为零。原图比例要和配置一致。多套方案共用页面时，请分别限定或改名 `.croprail` 选择器。
- 样式使用 [CSS 容器查询](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries)。无解时仍会铺满画框，尽量对准主体，但可能裁切或重叠。不支持容器查询的旧浏览器使用普通居中裁剪。
- 主体在不同空白区域间切换时可能跳动。边缘接触视为可行，建议框选时给像素舍入留点余量。交互滑轨范围是 0.25 至 5，显示的计算区间和命令行结果不受滑轨范围限制。

## 测试和离线打包

运行 `npm test` 检查几何计算和命令行。在本地打开 `test/browser.html` 核对 120 组 CSS 渲染结果。运行 `node build.js` 可以生成内嵌全部样式、脚本和示例插图的单文件 `CropRail.html`。

遇到问题时，可以只提供 JSON、画框尺寸和浏览器版本，无需公开原图。

[MIT 许可证](LICENSE) · 附带原创[山湖热气球插图](docs/alpine.svg)。
