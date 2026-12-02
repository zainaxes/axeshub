const fs = require("node:fs");
const path = require("node:path");

/**
 * @param {import('expo/config').ConfigContext} ctx
 * @returns {import('expo/config').ExpoConfig}
 */
module.exports = ({ config }) => {
  const hasGoogleServices = fs.existsSync(path.resolve(__dirname, "google-services.json"));
  const easProjectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;

  return {
    ...config,
    name: "Axes Hub",
    slug: "axeshub",
    scheme: "axeshub",
    version: "2.0.2",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    backgroundColor: "#F1F1F1",
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.zainaxes.axeshub",
      buildNumber: "13",
      infoPlist: {
        NSCameraUsageDescription: "Used to take product photos and scan SKU barcodes.",
        NSPhotoLibraryUsageDescription: "Used to upload product photos to your store catalog.",
      },
    },
    android: {
      package: "com.zainaxes.axeshub",
      versionCode: 14,
      adaptiveIcon: {
        backgroundColor: "#161518",
        foregroundImage: "./assets/android-icon-foreground.png",
        backgroundImage: "./assets/android-icon-background.png",
        monochromeImage: "./assets/android-icon-monochrome.png",
      },
      permissions: [
        "android.permission.INTERNET",
        "android.permission.ACCESS_NETWORK_STATE",
        "android.permission.CAMERA",
        "android.permission.POST_NOTIFICATIONS",
      ],
      ...(hasGoogleServices ? { googleServicesFile: "./google-services.json" } : {}),
    },
    runtimeVersion: {
      policy: "appVersion",
    },
    ...(easProjectId
      ? {
          updates: {
            url: `https://u.expo.dev/${easProjectId}`,
          },
          extra: {
            eas: { projectId: easProjectId },
          },
        }
      : {}),
    plugins: [
      ["expo-router", { root: "./src/app" }],
      "expo-secure-store",
      "expo-sqlite",
      "expo-font",
      [
        "expo-splash-screen",
        {
          image: "./assets/splash-icon.png",
          resizeMode: "contain",
          backgroundColor: "#161518",
          imageWidth: 180,
        },
      ],
      "expo-web-browser",
      [
        "expo-notifications",
        {
          icon: "./assets/icon.png",
          color: "#000000",
        },
      ],
      [
        "expo-image-picker",
        {
          photosPermission: "Allow Axes Hub to access your photos to upload product images.",
          cameraPermission: "Allow Axes Hub to use your camera to photograph products.",
        },
      ],
      [
        "expo-audio",
        {
          microphonePermission: "Allow Axes Hub to access your microphone for voice commands to Axes Agent.",
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
    },
  };
};
