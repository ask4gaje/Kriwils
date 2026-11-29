import { Gabarito_700Bold, Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito';
import {
  HankenGrotesk_400Regular,
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
  HankenGrotesk_700Bold,
} from '@expo-google-fonts/hanken-grotesk';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import Head from 'expo-router/head';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider, useSession } from '@/session/session';
import { strings } from '@/strings';
import { useTheme, font } from '@/theme/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 60_000 } } }),
  );
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={client}>
        <SessionProvider>
          <Root />
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const { status } = useSession();
  const t = useTheme();
  // Font dimuat sebelum layar pertama tampil. Bila gagal, aplikasi tetap jalan
  // dengan font sistem daripada menahan layar kosong.
  const [fontsLoaded, fontError] = useFonts({
    Gabarito_700Bold,
    Gabarito_800ExtraBold,
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
  });
  const fontsReady = fontsLoaded || !!fontError;

  useEffect(() => {
    if (status !== 'booting' && fontsReady) SplashScreen.hideAsync().catch(() => undefined);
  }, [status, fontsReady]);

  if (!fontsReady) return null;

  return (
    <>
      <Head>
        <title>Kriwils</title>
        <meta
          name="description"
          content="Gabung kuis dengan satu kode, kerjakan, lalu lihat layang-layangmu terbang setinggi skormu."
        />
        <meta name="theme-color" content="#2B4BE0" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </Head>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerTintColor: t.tint,
          headerTitleStyle: { color: t.label, fontFamily: font.displaySemi, fontSize: 18 },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: t.background },
          contentStyle: { backgroundColor: t.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="login"
          options={{ presentation: 'modal', title: strings.auth.loginTitle, headerShown: false }}
        />
        <Stack.Screen
          name="register"
          options={{ presentation: 'modal', title: strings.auth.registerTitle, headerShown: false }}
        />
        <Stack.Screen name="play/[attemptId]" options={{ headerShown: false }} />
        <Stack.Screen name="result" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="quiz/[id]" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}
