/**
 * Draw the social card and the site icons from the game's own art.
 *
 * The card is composed in a browser so the lettering is the site's own
 * self-hosted fonts; the icon is Mike's mitten, cut from his sprite.
 *
 * Usage (needs `pnpm dev`):
 *   pnpm exec tsx scripts/social.ts [--base http://localhost:3000]
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const at = process.argv.indexOf("--base");
const BASE = at >= 0 ? process.argv[at + 1]! : "http://localhost:3000";
const APP = path.join(process.cwd(), "app");
const ART = path.join(process.cwd(), "public", "fighters");

const CARD = `
<div style="position:fixed;inset:0;z-index:99;overflow:hidden;background:#0b0e1f;color:#f5e6c8;text-align:center">
  <div style="position:absolute;left:50%;bottom:-1px;width:1536px;height:448px;transform:translateX(-50%);
    background:url(/fighters/title/key-art.png) 0 0/1536px 448px no-repeat;image-rendering:pixelated"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(#0b0e1f 0 182px,transparent 260px 520px,rgba(11,14,31,.9) 570px)"></div>
  <p style="position:absolute;inset:44px 0 auto;margin:0;font:400 26px var(--font-data);letter-spacing:.14em;color:#65dde5">INNGEST'S MOST DIFFICULT HOLIDAY PUNCH</p>
  <h1 style="position:absolute;inset:98px 0 auto;margin:0;font:400 63px/1 var(--font-press-start);color:#f2b84b;
    text-shadow:4px 0 0 #0b0e1f,-4px 0 0 #0b0e1f,0 -4px 0 #0b0e1f,6px 6px 0 #b83246;white-space:nowrap">SEASON'S BEATINGS</h1>
  <p style="position:absolute;inset:auto 0 26px;margin:0;font:400 40px/1 var(--font-ui);text-shadow:3px 3px 0 #0b0e1f">One punch. Twelve workflow primitives. Every one of them real.</p>
</div>`;

async function card() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate((html) => {
    document.body.insertAdjacentHTML("beforeend", html);
  }, CARD);
  await page.evaluate(() => document.fonts.ready);
  // The dev server's own badge lives in a shadow root above everything.
  await page.addStyleTag({ content: "nextjs-portal{display:none}" });
  await page.waitForTimeout(500);
  const shot = await page.screenshot();
  await browser.close();
  await sharp(shot)
    .png({ palette: true, colours: 256, dither: 0 })
    .toFile(path.join(APP, "opengraph-image.png"));
  fs.writeFileSync(
    path.join(APP, "opengraph-image.alt.txt"),
    "Season's Beatings: a small pixel boxer in a bobble hat and mittens, seen from behind, faces a robot Santa in the ring with eleven more opponents waiting in the dark.",
  );
}

/** Mike's near mitten with its retry arrow, on the ring's navy. */
async function mitten(size: number): Promise<Buffer> {
  const glove = await sharp(path.join(ART, "mike-retry", "idle.png"))
    .extract({ left: 15, top: 41, width: 23, height: 20 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  // His hat and sleeve share the crop: keep the reds, the arrow and the ink.
  const { data, info } = glove;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 4;
      const blue = data[i + 2]! > data[i]! + 8;
      const cream = data[i + 1]! > 200;
      const outside = x > 20 || (cream && (x > 16 || y > 14));
      if (blue || outside) data[i + 3] = 0;
    }
  }
  const cut = await sharp(data, { raw: info }).png().toBuffer();
  const cell = await sharp({
    create: { width: 24, height: 24, channels: 4, background: "#16233a" },
  })
    .composite([{ input: cut, left: 2, top: 2 }])
    .png()
    .toBuffer();
  return sharp(cell).resize(size, size, { kernel: "nearest" }).png().toBuffer();
}

/** An .ico is a small directory in front of ordinary PNG files. */
function ico(images: { size: number; png: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, png }, i) => {
    const e = 6 + i * 16;
    head.writeUInt8(size, e);
    head.writeUInt8(size, e + 1);
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(png.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map((x) => x.png)]);
}

async function main() {
  fs.writeFileSync(path.join(APP, "icon.png"), await mitten(192));
  fs.writeFileSync(path.join(APP, "apple-icon.png"), await mitten(192));
  const sizes = [24, 48];
  fs.writeFileSync(
    path.join(APP, "favicon.ico"),
    ico(await Promise.all(sizes.map(async (size) => ({ size, png: await mitten(size) })))),
  );
  await card();
  console.log("wrote app/opengraph-image.png, icon.png, apple-icon.png, favicon.ico");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
