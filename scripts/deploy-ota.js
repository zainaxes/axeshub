const crypto = require('crypto');
const https = require('https');
const fs = require('fs');
const path = require('path');

// Load environment variables from .env.local if not already present in process.env
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

const ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const BUCKET_NAME = process.env.R2_BUCKET_NAME || 'zainaxes-media';
const PUBLIC_BASE_URL = process.env.NEXT_PUBLIC_R2_PUBLIC_URL || `https://pub-2d74ef5720014a50b17f3a9a5cf2be0a.r2.dev`;

if (!ACCOUNT_ID || !ACCESS_KEY_ID || !SECRET_ACCESS_KEY) {
  console.error('Error: Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) are missing from .env.local / environment.');
  process.exit(1);
}

const host = `${ACCOUNT_ID}.r2.cloudflarestorage.com`;

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmac(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

async function upload(key, contentBuffer, contentType) {
  const date = new Date();
  const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256(contentBuffer);

  const canonicalUri = '/' + BUCKET_NAME + '/' + key;
  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = `PUT\n${canonicalUri}\n\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;

  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${sha256(canonicalRequest)}`;

  const kDate = hmac('AWS4' + SECRET_ACCESS_KEY, dateStamp);
  const kRegion = hmac(kDate, 'auto');
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authHeader = `AWS4-HMAC-SHA256 Credential=${ACCESS_KEY_ID}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: host,
      path: canonicalUri,
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'Content-Length': contentBuffer.length,
        'x-amz-date': amzDate,
        'x-amz-content-sha256': payloadHash,
        'Authorization': authHeader
      }
    }, (res) => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve({ code: res.statusCode, body: b }));
    });
    req.on('error', reject);
    req.write(contentBuffer);
    req.end();
  });
}

async function run() {
  const apkCandidatePaths = [
    path.resolve(process.cwd(), '../zainaxes-android-app/android/app/build/outputs/apk/debug/app-debug.apk'),
    path.resolve(process.cwd(), '../zainaxes-android-app/android/app/build/outputs/apk/release/app-release-unsigned.apk'),
    path.resolve(process.cwd(), '../zainaxes-android-app/android/app/build/outputs/apk/release/app-release.apk'),
    path.resolve('E:/Projects/Apps/zainaxes-android-app/android/app/build/outputs/apk/debug/app-debug.apk'),
    path.resolve(process.cwd(), '../legacy/zainaxes-engine-manager.apk'),
    path.resolve('E:/Projects/legacy/zainaxes-engine-manager.apk'),
    path.resolve(process.cwd(), '../legacy/app/build/outputs/apk/release/app-release.apk')
  ];

  const apkPath = apkCandidatePaths.find(p => fs.existsSync(p));
  if (!apkPath) {
    console.error('APK not found in expected locations:', apkCandidatePaths);
    process.exit(1);
  }

  const apkBuffer = fs.readFileSync(apkPath);
  const apkSizeMb = (apkBuffer.length / (1024 * 1024)).toFixed(2);
  console.log(`[OTA Deploy] Uploading APK (${apkSizeMb} MB) to R2 updates/zedot-manager.apk and updates/zainaxes-engine-manager.apk...`);

  // Upload as zedot-manager.apk (primary)
  const apkUpload1 = await upload('updates/zedot-manager.apk', apkBuffer, 'application/vnd.android.package-archive');
  if (apkUpload1.code !== 200) {
    console.error('APK upload to zedot-manager.apk failed with status:', apkUpload1.code, apkUpload1.body);
    process.exit(1);
  }
  // Upload alias as zainaxes-engine-manager.apk (for backwards compatibility with existing installed apps)
  const apkUpload2 = await upload('updates/zainaxes-engine-manager.apk', apkBuffer, 'application/vnd.android.package-archive');
  if (apkUpload2.code !== 200) {
    console.warn('Warning: Alias upload to zainaxes-engine-manager.apk failed:', apkUpload2.code);
  }
  console.log(`[OTA Deploy] APKs uploaded successfully (HTTP 200).`);

  const versionCode = 11;
  const versionName = "1.6.4";

  const versionConfig = {
    versionCode,
    versionName,
    appName: "ZEDOT",
    tagline: "Commerce, Built In.",
    heroLine: "Why Buy What Should Be Built In?",
    supportingCopy: "Built Around Your Business. Not Around Apps.",
    apkUrl: `${PUBLIC_BASE_URL}/updates/zedot-manager.apk`,
    legacyApkUrl: `${PUBLIC_BASE_URL}/updates/zainaxes-engine-manager.apk`,
    fileSizeMb: parseFloat(apkSizeMb),
    releaseNotes: "• ZEDOT v1.6.4 — Core Sync & Mobile Companion Engine Update\n• Floating capsule dock, Quick Sale, and responsive store manager\n• High-resolution vector-aligned adaptive launcher icons for all Android OEM masks\n• Direct connection to cloud backend (zainaxes-engine.vercel.app)\n• Dynamic multi-tenant store routing and live Theme Studio preview\n• Customer Account Engine: Single-use OTP auth, address book & cross-device cart sync\n• 5 Shopify-benchmarked themes & 27 dynamic sections\n• Server URL switcher in Settings / About",
    forceUpdate: true,
    updatedAt: new Date().toISOString()
  };

  const jsonBuffer = Buffer.from(JSON.stringify(versionConfig, null, 2), 'utf-8');
  console.log(`[OTA Deploy] Uploading version.json (v${versionName} - code ${versionCode}) to R2 updates/version.json...`);
  const jsonUpload = await upload('updates/version.json', jsonBuffer, 'application/json');
  if (jsonUpload.code !== 200) {
    console.error('version.json upload failed with status:', jsonUpload.code, jsonUpload.body);
    process.exit(1);
  }
  console.log(`[OTA Deploy] version.json uploaded successfully (HTTP 200).`);

  console.log('\n=========================================');
  console.log(' ZEDOT OTA UPDATE DEPLOYED TO CLOUDFLARE R2 ');
  console.log('=========================================');
  console.log(`App Name:     ZEDOT`);
  console.log(`Version Name: ${versionName}`);
  console.log(`Version Code: ${versionCode}`);
  console.log(`Config URL:   ${PUBLIC_BASE_URL}/updates/version.json`);
  console.log(`Primary APK:  ${PUBLIC_BASE_URL}/updates/zedot-manager.apk`);
  console.log(`Legacy APK:   ${PUBLIC_BASE_URL}/updates/zainaxes-engine-manager.apk`);
  console.log('=========================================\n');
}

run().catch(err => {
  console.error('[OTA Deploy] Fatal error:', err);
  process.exit(1);
});
