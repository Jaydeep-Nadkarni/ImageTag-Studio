// Renders build/icon.png (1024px) from the app's SVG mark. electron-builder
// derives the Windows .ico and macOS .icns from it.
const path = require('node:path');
const sharp = require('sharp');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect x="1" y="1" width="30" height="30" rx="7" fill="#18181b"/>
  <circle cx="13" cy="13" r="6.5" fill="none" stroke="#fff" stroke-width="2.5"/>
  <path d="M18 18l6 6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="13" cy="13" r="2" fill="#3b82f6"/>
</svg>`;

const out = path.join(__dirname, '..', 'build', 'icon.png');
sharp(Buffer.from(svg), { density: 2400 })
  .resize(1024, 1024)
  .png()
  .toFile(out)
  .then((info) => console.log(`Wrote ${out} (${info.width}x${info.height})`))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
