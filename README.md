# CropRail

**Keep a face, product or logo in frame, even when a headline gets in the way.**

[**Open the studio →**](https://rin-west.github.io/croprail/#en) · [中文说明](README.zh-CN.md) · [How it works](GEOMETRY.md) · [Downloads](https://github.com/rin-west/croprail/releases)

[![At 9:16 a center crop cuts the balloon in half. CropRail places it above the headline.](examples/comparison.svg)](https://rin-west.github.io/croprail/#en)

Try **9:16** in the studio and switch between **Center** and **CropRail**. Then try **16:9**. The same balloon fits above the headline on a phone and beside it on a banner. Move the headline into the middle and watch the green intervals change.

CropRail works out **which aspect ratios are possible** for one photo, a protected subject and up to eight rectangular overlays. It picks the least additional zoom at each ratio and compiles the result to CSS container queries. Your page needs one image and **zero runtime JavaScript**.

## Use it in a design

1. [Open the studio](https://rin-west.github.io/croprail/#en) or open `docs/index.html` locally. Drop in a JPG, PNG, WebP or AVIF. The studio processes images in your browser.
2. Drag a box around the whole subject. Leave a little room at the edges. Move and resize the headline box to reserve space for your actual text. Add other boxes for buttons or badges.
3. Scrub the rail or press **Sweep**. Green means the subject fits. Stripes indicate impossible frames under your current zoom cap. Try moving a box or changing the cap.
4. Choose **Export CSS**. Copy both the CSS and HTML, replace `photo.jpg`, set an appropriate `alt`, size the frame and put your own content in the zones. The preview headline is a placeholder.

Save the **JSON** tab to keep your layout. Reopen the same image and drop the JSON onto the studio to restore it. Recipes contain only dimensions, rectangles and a zoom limit. The studio checks the dimensions when restoring a recipe.

## Use it in a build

Node.js 18 or later. No package installation or build step is needed to run the CLI.

```sh
git clone https://github.com/rin-west/croprail.git
cd croprail
node cli.js examples/balloon.json ranges
node cli.js examples/balloon.json check 9:16 1:1 16:9
node cli.js examples/balloon.json css > hero.css
node cli.js examples/balloon.json html > hero.html
```

The example works from about **0.337 to 3.955** (width divided by height). A 4:1 banner is just outside that range. Try `node cli.js examples/balloon.json check 4:1` to see the failure. Use `-` in place of the file to read standard input.

| Exit | Meaning |
| --- | --- |
| 0 | Success. In check mode all requested frames fit. |
| 1 | At least one requested frame cannot fit. |
| 2 | Invalid arguments, unreadable file or invalid recipe. |

### JavaScript API

```js
const { plan, placement, css, html } = require('./docs/croprail.js')
const layout = plan({
  image: [1600, 1000],
  subject: [0.59, 0.17, 0.77, 0.555],
  overlays: [[0.05, 0.48, 0.62, 0.86]],
  maxZoom: 1.5
})

console.log(layout.ranges)
console.log(placement(layout, 9 / 16).zoom)  // about 1.169
console.log(placement(layout, 4).feasible)   // false
const stylesheet = css(layout)
const markup = html(layout)
```

Rectangles use **[left, top, right, bottom]** between 0 and 1. Subject coordinates refer to the original image. Overlay coordinates refer to the final frame. Zoom is relative to the smallest image that covers the frame, with an inclusive cap from 1 to 10. The default cap is 1.5.

## Where it stops

- The solver uses one protected rectangle and fixed proportional overlay boxes. Include all important faces in that box. Leave room for text wrapping and test the actual copy. The tool does not measure typography or contrast.
- The frame needs explicit dimensions and zero padding. Keep the original image aspect ratio. The generated rules target `.croprail` and its direct children. Scope or rename the selector when using different recipes together.
- The CSS uses [size container queries and container units](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries). Outside a feasible interval, the fallback keeps the frame covered and aims at the subject. Overlap or clipping is then possible. Older browsers get ordinary center cover.
- A switch between clear regions can cause a jump. Tangent edges count as a fit. Allow a small margin for rounding and browser subpixels. The interactive rail spans 0.25–5, while the reported intervals and CLI cover the full calculated range.

## Develop and verify

Run `npm test` for the CLI and geometric checks. Open [test/browser.html](test/browser.html) locally to compare 120 rendered CSS placements against the numeric model. Run `node build.js` to produce a standalone `CropRail.html` with the demo artwork, scripts and styles embedded.

The [geometry notes](GEOMETRY.md) explain why sampling common devices misses some layouts and how an independent checker tests the solver. A useful bug report includes a JSON recipe, frame dimensions and browser version. No private photo is needed.

[MIT](LICENSE) · Includes the original [alpine balloon illustration](docs/alpine.svg).
