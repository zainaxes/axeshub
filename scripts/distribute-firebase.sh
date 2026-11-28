#!/usr/bin/env bash
set -euo pipefail

APK_PATH="${1:-dist/axeshub-release-signed.apk}"

if [ ! -f "$APK_PATH" ]; then
  echo "Signed APK not found at: $APK_PATH"
  exit 1
fi

if [ -f "android/app/google-services.json" ]; then
  echo "Uploading via Gradle Firebase App Distribution..."
  (cd android && ./gradlew appDistributionUploadRelease)
  exit 0
fi

if command -v firebase >/dev/null 2>&1 && [ -n "${FIREBASE_APP_ID:-}" ]; then
  echo "Uploading via Firebase CLI..."
  firebase appdistribution:distribute "$APK_PATH" \
    --app "$FIREBASE_APP_ID" \
    --groups "${FIREBASE_TESTER_GROUPS:-testers}" \
    --release-notes "${FIREBASE_RELEASE_NOTES:-Axes Hub v2.0.0 release}"
  exit 0
fi

echo "To distribute to Firebase App Testing:"
echo "1. Download google-services.json from Firebase Console for package com.zainaxes.axeshub"
echo "2. Place it at android/app/google-services.json"
echo "3. Set FIREBASE_APP_ID and run: ./scripts/distribute-firebase.sh"
exit 1
