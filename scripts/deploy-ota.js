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
const BUCKET_NAME = process.env.R2_BUCKET_NAME || 'zedwix-media';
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
    path.resolve(process.cwd(), '../zedwix-android-app/android/app/build/outputs/apk/debug/app-debug.apk'),
    path.resolve(process.cwd(), '../zedwix-android-app/android/app/build/outputs/apk/release/app-release-unsigned.apk'),
    path.resolve(process.cwd(), '../zedwix-android-app/android/app/build/outputs/apk/release/app-release.apk'),
    path.resolve('E:/Projects/Apps/zedwix-android-app/android/app/build/outputs/apk/debug/app-debug.apk'),
    path.resolve(process.cwd(), '../legacy/zedwix-engine-manager.apk'),
    path.resolve('E:/Projects/legacy/zedwix-engine-manager.apk'),
    path.resolve(process.cwd(), '../legacy/app/build/outputs/apk/release/app-release.apk')
  ];

  const apkPath = apkCandidatePaths.find(p => fs.existsSync(p));
  if (!apkPath) {
    console.error('APK not found in expected locations:', apkCandidatePaths);
    process.exit(1);
  }

  const apkBuffer = fs.readFileSync(apkPath);
  const apkSizeMb = (apkBuffer.length / (1024 * 1024)).toFixed(2);
  console.log(`[OTA Deploy] Uploading APK (${apkSizeMb} MB) from ${apkPath} to R2 updates/zedwix-engine-manager.apk...`);

  const apkUpload = await upload('updates/zedwix-engine-manager.apk', apkBuffer, 'application/vnd.android.package-archive');
  if (apkUpload.code !== 200) {
    console.error('APK upload failed with status:', apkUpload.code, apkUpload.body);
    process.exit(1);
  }
  console.log(`[OTA Deploy] APK uploaded successfully (HTTP 200).`);

  // Detect version from gradle if available, or fallback to config
  let versionCode = 5;
  let versionName = "1.4.0";
  const gradlePath = path.resolve('E:/Projects/legacy/app/build.gradle.kts');
  if (fs.existsSync(gradlePath)) {
    const gradle = fs.readFileSync(gradlePath, 'utf8');
    const vcMatch = gradle.match(/versionCode\s*=\s*(\d+)/);
    const vnMatch = gradle.match(/versionName\s*=\s*"([^"]+)"/);
    if (vcMatch) versionCode = parseInt(vcMatch[1], 10);
    if (vnMatch) versionName = vnMatch[1];
  }

  const versionConfig = {
    versionCode,
    versionName,
    apkUrl: `${PUBLIC_BASE_URL}/updates/zedwix-engine-manager.apk`,
    fileSizeMb: parseFloat(apkSizeMb),
    releaseNotes: "• Rebranded to ZedHub with official new brand identity & icons\n• Renamed AI Voice Store Manager to Zed\n• Self-Serve Store Creation Wizard: Launch stores in 30 seconds with zero manual setup\n• Instant slug validation & automated catalog seeding\n• Full category CRUD, stock delta control & granular voice permissions\n• Resilient multilingual speech & TTS fallback engine",
    forceUpdate: false,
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
  console.log(' OTA UPDATE DEPLOYED TO CLOUDFLARE R2 ');
  console.log('=========================================');
  console.log(`Version Name: ${versionName}`);
  console.log(`Version Code: ${versionCode}`);
  console.log(`Config URL:   ${PUBLIC_BASE_URL}/updates/version.json`);
  console.log(`APK URL:      ${PUBLIC_BASE_URL}/updates/zedwix-engine-manager.apk`);
  console.log('=========================================\n');
}

run().catch(err => {
  console.error('[OTA Deploy] Fatal error:', err);
  process.exit(1);
});
