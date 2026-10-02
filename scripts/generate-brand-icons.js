const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const srcImage = 'C:/Users/SKY/.gemini/antigravity-ide/brain/23001ee6-f968-4ed2-8138-cf9d6f10da86/.user_uploaded/media_1790916746196.png';

async function generate() {
  console.log('[Brand Icons] Generating icons from:', srcImage);
  if (!fs.existsSync(srcImage)) {
    throw new Error('Source icon not found at: ' + srcImage);
  }

  const base = sharp(srcImage);

  // 1. Web public assets
  const publicDir = path.resolve('public');
  if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });

  await base.clone().resize(512, 512).png().toFile(path.join(publicDir, 'logo.png'));
  await base.clone().resize(512, 512).png().toFile(path.join(publicDir, 'icon.png'));
  await base.clone().resize(192, 192).png().toFile(path.join(publicDir, 'icon-192.png'));
  await base.clone().resize(32, 32).png().toFile(path.join(publicDir, 'favicon-32x32.png'));

  // Next.js App Router icons
  const appDir = path.resolve('src/app');
  await base.clone().resize(32, 32).png().toFile(path.join(appDir, 'icon.png'));
  await base.clone().resize(180, 180).png().toFile(path.join(appDir, 'apple-icon.png'));
  await base.clone().resize(32, 32).toFile(path.join(appDir, 'favicon.ico'));
  await base.clone().resize(32, 32).toFile(path.join(publicDir, 'favicon.ico'));

  console.log('[Brand Icons] Web icons generated.');

  // 2. Android Mipmap assets
  const androidRes = path.resolve('E:/Projects/legacy/app/src/main/res');
  if (fs.existsSync(androidRes)) {
    const densities = [
      { dir: 'mipmap-mdpi', size: 48 },
      { dir: 'mipmap-hdpi', size: 72 },
      { dir: 'mipmap-xhdpi', size: 96 },
      { dir: 'mipmap-xxhdpi', size: 144 },
      { dir: 'mipmap-xxxhdpi', size: 192 }
    ];

    for (const d of densities) {
      const targetDir = path.join(androidRes, d.dir);
      if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

      // Square icon
      await base.clone().resize(d.size, d.size).png().toFile(path.join(targetDir, 'ic_launcher.png'));

      // Round icon with circular mask
      const circleMask = Buffer.from(
        `<svg width="${d.size}" height="${d.size}"><circle cx="${d.size / 2}" cy="${d.size / 2}" r="${d.size / 2}" fill="#ffffff"/></svg>`
      );
      await base.clone()
        .resize(d.size, d.size)
        .composite([{ input: circleMask, blend: 'dest-in' }])
        .png()
        .toFile(path.join(targetDir, 'ic_launcher_round.png'));
    }

    // Android drawable assets
    const drawableDir = path.join(androidRes, 'drawable');
    if (!fs.existsSync(drawableDir)) fs.mkdirSync(drawableDir, { recursive: true });

    await base.clone().resize(512, 512).png().toFile(path.join(drawableDir, 'ic_zed_logo.png'));
    await base.clone().resize(432, 432).png().toFile(path.join(drawableDir, 'ic_launcher_foreground.png'));

    console.log('[Brand Icons] Android icons generated.');
  }

  console.log('[Brand Icons] All icons successfully generated!');
}

generate().catch(err => {
  console.error('[Brand Icons] Error:', err);
  process.exit(1);
});
