// Makes every app icon from one design: a white dollar sign over a mint bar
// (the "winning" bar from the results box) on the hero's navy gradient.
//
// To change the icon, edit iconSvg() below, then from the project folder run:
//   node icons/make-icons.cjs
// It needs the test tools installed (npm install), because it draws the icons
// in Chrome so the dollar sign uses the app's own font, Atkinson Hyperlegible.
//
// What it makes:
//   icons/icon16.png … icon512.png  rounded corners, for browsers and desktops
//   icons/apple-touch-icon.png      square corners (iPhone and iPad round
//                                    them), no transparency
//   icons/maskable-192.png, -512    for Android, which crops icons into its
//                                    own shape; the design sits inside the
//                                    middle 80% so nothing gets cut off
//   favicon.ico                     16, 32 and 48 px, for older browsers
const path = require('path');
const fs = require('fs');
const { chromium } = require('@playwright/test');

const root = path.join(__dirname, '..');
// The font goes in as a data: URL, since a page made with setContent can't
// load files from disk
const fontUrl = 'data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'fonts', 'atkinson-hyperlegible-700.woff2')).toString('base64');

// The design, drawn on a 512 × 512 grid.
//   rounded: true for rounded corners (transparent outside them)
//   scale:   shrinks the dollar sign and bar (for the maskable safe zone)
function iconSvg({ rounded = true, scale = 1 } = {}) {
    const rx = rounded ? 114 : 0;
    const art = `
        <text x="256" y="298" text-anchor="middle" font-family="AH"
            font-weight="700" font-size="280" fill="#fff">$</text>
        <rect x="128" y="356" width="256" height="52" rx="26" fill="#6ee7b7"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
        <defs>
            <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#002855"/>
                <stop offset="1" stop-color="#00427f"/>
            </linearGradient>
            <radialGradient id="glow" cx="0.92" cy="0" r="0.5">
                <stop offset="0" stop-color="#10b981" stop-opacity="0.22"/>
                <stop offset="1" stop-color="#10b981" stop-opacity="0"/>
            </radialGradient>
        </defs>
        <rect width="512" height="512" rx="${rx}" fill="url(#bg)"/>
        <rect width="512" height="512" rx="${rx}" fill="url(#glow)"/>
        <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${art}</g>
    </svg>`;
}

const outputs = [
    ...[16, 32, 48, 128, 192, 512].map(size => ({ file: `icons/icon${size}.png`, size })),
    { file: 'icons/apple-touch-icon.png', size: 180, rounded: false },
    { file: 'icons/maskable-192.png', size: 192, rounded: false, scale: 0.8 },
    { file: 'icons/maskable-512.png', size: 512, rounded: false, scale: 0.8 }
];

// A .ico file is a small header plus PNG images (allowed since Windows Vista)
function makeIco(pngs) {
    const header = Buffer.alloc(6 + 16 * pngs.length);
    header.writeUInt16LE(0, 0); // reserved
    header.writeUInt16LE(1, 2); // type: icon
    header.writeUInt16LE(pngs.length, 4);
    let offset = header.length;
    pngs.forEach(({ size, data }, i) => {
        const e = 6 + 16 * i;
        header.writeUInt8(size >= 256 ? 0 : size, e);
        header.writeUInt8(size >= 256 ? 0 : size, e + 1);
        header.writeUInt8(0, e + 2); // no palette
        header.writeUInt8(0, e + 3);
        header.writeUInt16LE(1, e + 4); // color planes
        header.writeUInt16LE(32, e + 6); // bits per pixel
        header.writeUInt32LE(data.length, e + 8);
        header.writeUInt32LE(offset, e + 12);
        offset += data.length;
    });
    return Buffer.concat([header, ...pngs.map(p => p.data)]);
}

(async () => {
    const browser = await chromium.launch({ channel: 'chrome' }); // your installed Chrome, like the tests
    // One fixed-size window for every icon: resizing between icons made Chrome
    // capture garbled images
    const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
    const rendered = {};
    for (const { file, size, rounded, scale } of outputs) {
        await page.setContent(`<!DOCTYPE html><style>
            @font-face { font-family: AH; font-weight: 700; src: url('${fontUrl}'); }
            html, body { margin: 0; background: transparent; }
            svg { display: block; width: ${size}px; height: ${size}px; }
        </style>${iconSvg({ rounded, scale })}`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(100);
        const data = await page.screenshot({ omitBackground: rounded !== false, clip: { x: 0, y: 0, width: size, height: size } });
        fs.writeFileSync(path.join(root, file), data);
        rendered[file] = { size, data };
        console.log(`made ${file}`);
    }
    fs.writeFileSync(path.join(root, 'favicon.ico'), makeIco([16, 32, 48].map(s => rendered[`icons/icon${s}.png`])));
    console.log('made favicon.ico');
    await browser.close();
})();
