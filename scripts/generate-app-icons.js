const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const SOURCE_PATH = 'C:\\Users\\SKY\\.gemini\\antigravity-ide\\brain\\692d407f-0f30-4c17-863a-bcb616f0923e\\.user_uploaded\\media_1791526945326.png';
const RES_DIR = path.resolve('E:/Projects/Apps/zedwix-android-app/android/app/src/main/res');
const WWW_DIR = path.resolve('E:/Projects/Apps/zedwix-android-app/www');
const ZEDHUB_PUBLIC_DIR = path.resolve('E:/Projects/Apps/zedhub/public');
const ZEDHUB_APP_DIR = path.resolve('E:/Projects/Apps/zedhub/src/app');

async function main() {
  console.log('[Icon Generator] Reading source icon...');
  const { data, info } = await sharp(SOURCE_PATH).raw().toBuffer({ resolveWithObject: true });

  const width = info.width;
  const height = info.height;

  // 1. Extract pure white emblem with transparency
  // The emblem is white (> 180 brightness)
  const emblemBuffer = Buffer.alloc(width * height * 4);
  let minX = width, maxX = 0, minY = height, maxY = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];

      // Pixel brightness
      const brightness = 0.299 * r + 0.587 * g + 0.114 * b;

      if (brightness > 60 && a > 30) {
        // Smooth alpha feathering
        let alpha = 0;
        if (brightness >= 180) {
          alpha = 255;
        } else {
          alpha = Math.round(((brightness - 60) / 120) * 255);
        }

        emblemBuffer[idx] = 255;     // Pure white R
        emblemBuffer[idx + 1] = 255; // Pure white G
        emblemBuffer[idx + 2] = 255; // Pure white B
        emblemBuffer[idx + 3] = alpha;

        if (alpha > 40) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      } else {
        emblemBuffer[idx] = 0;
        emblemBuffer[idx + 1] = 0;
        emblemBuffer[idx + 2] = 0;
        emblemBuffer[idx + 3] = 0;
      }
    }
  }

  const emblemWidth = maxX - minX + 1;
  const emblemHeight = maxY - minY + 1;
  console.log(`[Icon Generator] Emblem bounds: (${minX}, ${minY}) to (${maxX}, ${maxY}) [${emblemWidth}x${emblemHeight}]`);

  // Crop emblem to exact bounds with transparent background
  const croppedEmblemBuffer = await sharp(emblemBuffer, {
    raw: { width, height, channels: 4 }
  })
    .extract({ left: minX, top: minY, width: emblemWidth, height: emblemHeight })
    .png()
    .toBuffer();

  // Create High-Res Master 1024x1024 Icons
  // Master Adaptive Foreground: 1024x1024 canvas with emblem sized to ~520px (centered in safe zone 66%)
  const FOREGROUND_SIZE = 1024;
  const TARGET_EMBLEM_SIZE = 500; // ~49% of 1024 (safely inside 66% circle of 675px)
  
  const resizedEmblemForForeground = await sharp(croppedEmblemBuffer)
    .resize(TARGET_EMBLEM_SIZE, TARGET_EMBLEM_SIZE, { fit: 'inside' })
    .toBuffer();

  const emblemMeta = await sharp(resizedEmblemForForeground).metadata();
  const padX = Math.round((FOREGROUND_SIZE - emblemMeta.width) / 2);
  const padY = Math.round((FOREGROUND_SIZE - emblemMeta.height) / 2);

  const masterForeground = await sharp({
    create: {
      width: FOREGROUND_SIZE,
      height: FOREGROUND_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    }
  })
    .composite([{ input: resizedEmblemForForeground, left: padX, top: padY }])
    .png()
    .toBuffer();

  // Master Square Legacy Launcher (Black rounded square, centered emblem)
  // 1024x1024 canvas with rounded black rectangle and white emblem
  const cornerRadius = 220; // sleek Apple/Shopify style squircle radius for 1024
  const maskSvg = Buffer.from(
    `<svg width="1024" height="1024"><rect x="0" y="0" width="1024" height="1024" rx="${cornerRadius}" ry="${cornerRadius}" fill="#0A0A0A"/></svg>`
  );

  const masterSquare = await sharp(maskSvg)
    .composite([{ input: resizedEmblemForForeground, left: padX, top: padY }])
    .png()
    .toBuffer();

  // Master Round Legacy Launcher (Solid black circle, centered emblem)
  const roundMaskSvg = Buffer.from(
    `<svg width="1024" height="1024"><circle cx="512" cy="512" r="512" fill="#0A0A0A"/></svg>`
  );
  const masterRound = await sharp(roundMaskSvg)
    .composite([{ input: resizedEmblemForForeground, left: padX, top: padY }])
    .png()
    .toBuffer();

  console.log('[Icon Generator] Master templates created. Generating Android Mipmaps...');

  // Mipmap Density Specs
  const densities = [
    { dir: 'mipmap-mdpi', launcherSize: 48, foregroundSize: 108 },
    { dir: 'mipmap-hdpi', launcherSize: 72, foregroundSize: 162 },
    { dir: 'mipmap-xhdpi', launcherSize: 96, foregroundSize: 216 },
    { dir: 'mipmap-xxhdpi', launcherSize: 144, foregroundSize: 324 },
    { dir: 'mipmap-xxxhdpi', launcherSize: 192, foregroundSize: 432 },
  ];

  for (const d of densities) {
    const targetDir = path.join(RES_DIR, d.dir);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

    // 1. ic_launcher.png
    await sharp(masterSquare)
      .resize(d.launcherSize, d.launcherSize)
      .png()
      .toFile(path.join(targetDir, 'ic_launcher.png'));

    // 2. ic_launcher_round.png
    await sharp(masterRound)
      .resize(d.launcherSize, d.launcherSize)
      .png()
      .toFile(path.join(targetDir, 'ic_launcher_round.png'));

    // 3. ic_launcher_foreground.png
    await sharp(masterForeground)
      .resize(d.foregroundSize, d.foregroundSize)
      .png()
      .toFile(path.join(targetDir, 'ic_launcher_foreground.png'));

    console.log(`  ✓ ${d.dir} generated (launcher: ${d.launcherSize}px, foreground: ${d.foregroundSize}px)`);
  }

  // Update values/ic_launcher_background.xml
  const bgXmlPath = path.join(RES_DIR, 'values', 'ic_launcher_background.xml');
  fs.writeFileSync(
    bgXmlPath,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0A0A0A</color>\n</resources>\n`,
    'utf-8'
  );
  console.log('  ✓ values/ic_launcher_background.xml updated to #0A0A0A');

  // Remove conflicting old vector foregrounds if present
  const oldFg = path.join(RES_DIR, 'drawable-v24', 'ic_launcher_foreground.xml');
  if (fs.existsSync(oldFg)) {
    fs.unlinkSync(oldFg);
    console.log('  ✓ Removed conflicting old robot vector: drawable-v24/ic_launcher_foreground.xml');
  }
  const oldBg = path.join(RES_DIR, 'drawable', 'ic_launcher_background.xml');
  if (fs.existsSync(oldBg)) {
    fs.unlinkSync(oldBg);
    console.log('  ✓ Removed conflicting old teal grid: drawable/ic_launcher_background.xml');
  }

  // Generate Splash Screens for drawable and drawable-*-*
  console.log('[Icon Generator] Generating Splash Screens...');
  const splashEmblemSize = 240;
  const splashEmblem = await sharp(croppedEmblemBuffer)
    .resize(splashEmblemSize, splashEmblemSize, { fit: 'inside' })
    .toBuffer();

  const splashDirs = [
    { dir: 'drawable', w: 480, h: 800 },
    { dir: 'drawable-port-mdpi', w: 320, h: 480 },
    { dir: 'drawable-port-hdpi', w: 480, h: 800 },
    { dir: 'drawable-port-xhdpi', w: 720, h: 1280 },
    { dir: 'drawable-port-xxhdpi', w: 960, h: 1600 },
    { dir: 'drawable-port-xxxhdpi', w: 1280, h: 1920 },
  ];

  for (const s of splashDirs) {
    const targetDir = path.join(RES_DIR, s.dir);
    if (!fs.existsSync(targetDir)) continue;

    const embW = Math.min(Math.round(s.w * 0.35), 360);
    const emb = await sharp(croppedEmblemBuffer).resize(embW, embW, { fit: 'inside' }).toBuffer();
    const embMeta = await sharp(emb).metadata();

    await sharp({
      create: {
        width: s.w,
        height: s.h,
        channels: 4,
        background: { r: 10, g: 10, b: 10, alpha: 1 }
      }
    })
      .composite([
        {
          input: emb,
          left: Math.round((s.w - embMeta.width) / 2),
          top: Math.round((s.h - embMeta.height) / 2)
        }
      ])
      .png()
      .toFile(path.join(targetDir, 'splash.png'));

    console.log(`  ✓ ${s.dir}/splash.png generated (${s.w}x${s.h})`);
  }

  // Also update Web App / Public assets with the official logo
  console.log('[Icon Generator] Updating Web Favicons & App Icons...');
  const webTargets = [
    path.join(WWW_DIR, 'favicon.png'),
    path.join(WWW_DIR, 'assets', 'icon.png'),
    path.join(ZEDHUB_PUBLIC_DIR, 'icon.png'),
    path.join(ZEDHUB_PUBLIC_DIR, 'apple-icon.png'),
    path.join(ZEDHUB_APP_DIR, 'icon.png'),
    path.join(ZEDHUB_APP_DIR, 'apple-icon.png'),
  ];

  for (const target of webTargets) {
    const parent = path.dirname(target);
    if (fs.existsSync(parent)) {
      await sharp(masterSquare)
        .resize(512, 512)
        .png()
        .toFile(target);
      console.log(`  ✓ Updated: ${target}`);
    }
  }

  console.log('\n[Icon Generator] ALL APP ICONS & SPLASH ASSETS PROFESSIONALLY ADJUSTED & GENERATED!\n');
}

main().catch(err => {
  console.error('[Icon Generator] Error:', err);
  process.exit(1);
});
