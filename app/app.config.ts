import type { ExpoConfig } from 'expo/config';

// Base origin of the integration layer. Paths in the client already include /api/v1.
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:6070';

export default (): ExpoConfig => ({
  name: 'Kriwils',
  slug: 'kriwils',
  scheme: 'kriwils',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'id.stei.kriwils',
  },
  android: {
    package: 'id.stei.kriwils',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#2B4BE0',
    },
  },
  web: {
    favicon: './assets/favicon.png',
    name: 'Kriwils',
    shortName: 'Kriwils',
    lang: 'id',
    description:
      'Gabung kuis dengan satu kode, kerjakan, lalu lihat layang-layangmu terbang setinggi skormu.',
    themeColor: '#2B4BE0',
    backgroundColor: '#F5F7FF',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-font',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 180,
        backgroundColor: '#F5F7FF',
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          buildArchs: ['arm64-v8a', 'x86_64'],
        },
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: { apiUrl },
});
