const crypto = require('crypto');
const https = require('https');
const fs = require('fs');
const path = require('path');

// Load environment variables from .env.local if present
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
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

const ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const BUCKET_NAME = process.env.R2_BUCKET_NAME || 'zainaxes-media';
const PUBLIC_BASE_URL = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL || 'https://pub-2d74ef5720014a50b17f3a9a5cf2be0a.r2.dev').replace(/\/$/, '');

if (!ACCOUNT_ID || !ACCESS_KEY_ID || !SECRET_ACCESS_KEY) {
  console.error('Error: Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) are required.');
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
        'Authorization': authHeader,
      },
    }, (res) => {
      let b = '';
      res.on('data', (c) => (b += c));
      res.on('end', () => resolve({ code: res.statusCode, body: b }));
    });
    req.on('error', reject);
    req.write(contentBuffer);
    req.end();
  });
}

async function run() {
  const apkCandidatePaths = [
    process.env.APK_PATH,
    path.resolve(process.cwd(), 'dist/axeshub-release-signed.apk'),
    path.resolve(process.cwd(), 'android/app/build/outputs/apk/release/app-release.apk'),
  ].filter(Boolean);

  const apkPath = apkCandidatePaths.find((p) => fs.existsSync(p));
  if (!apkPath) {
    console.error('Signed APK not found in:', apkCandidatePaths);
    process.exit(1);
  }

  const apkBuffer = fs.readFileSync(apkPath);
  const apkSizeMb = parseFloat((apkBuffer.length / (1024 * 1024)).toFixed(2));
  console.log(`[Axes Hub OTA] Uploading signed APK (${apkSizeMb} MB) to R2 updates/axeshub.apk...`);

  const apkUpload = await upload('updates/axeshub.apk', apkBuffer, 'application/vnd.android.package-archive');
  if (apkUpload.code !== 200) {
    console.error('APK upload failed:', apkUpload.code, apkUpload.body);
    process.exit(1);
  }

  const versionCode = Number(process.env.MOBILE_LATEST_VERSION_CODE || 12);
  const versionName = process.env.MOBILE_LATEST_VERSION_NAME || '2.0.0';

  const remoteConfig = {
    appId: 'com.zainaxes.axeshub',
    appName: 'Axes Hub',
    latestVersionCode: versionCode,
    latestVersionName: versionName,
    minSupportedVersionCode: Number(process.env.MOBILE_MIN_VERSION_CODE || 1),
    forceUpdate: process.env.MOBILE_FORCE_UPDATE === 'true',
    apkUrl: `${PUBLIC_BASE_URL}/updates/axeshub.apk`,
    fileSizeMb: apkSizeMb,
    releaseNotes: process.env.MOBILE_RELEASE_NOTES || 'Axes Hub v2.0.0 signed release',
    disabledFeatures: [],
    customNavItems: [],
    announcement: { enabled: false, text: '' },
    maintenanceMode: { enabled: false, message: '' },
    updatedAt: new Date().toISOString(),
  };

  const configBuf = Buffer.from(JSON.stringify(remoteConfig, null, 2), 'utf-8');
  const configUpload = await upload('updates/mobile-config.json', configBuf, 'application/json');
  if (configUpload.code !== 200) {
    console.error('mobile-config.json upload failed:', configUpload.code, configUpload.body);
    process.exit(1);
  }

  console.log(`[Axes Hub OTA] Deployed v${versionName} (code ${versionCode}) to ${PUBLIC_BASE_URL}/updates/axeshub.apk`);
}

run().catch((err) => {
  console.error('[Axes Hub OTA] Fatal error:', err);
  process.exit(1);
});
