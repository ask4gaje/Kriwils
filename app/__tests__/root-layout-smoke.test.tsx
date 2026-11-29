import { render } from '@testing-library/react-native';

import RootLayout from '../app/_layout';

jest.mock('expo-router', () => {
  function Stack({ children }: { children: React.ReactNode }) {
    return children;
  }
  Stack.Screen = function StackScreen() {
    return null;
  };
  return { Stack };
});
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(undefined),
  hideAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/session/session', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSession: () => ({ status: 'signedOut' }),
}));

// Layar ini hanya merakit provider dan konfigurasi navigasi deklaratif, tanpa
// logika keputusan sendiri (logika boot sesi ada di SessionProvider, diuji
// terpisah), jadi cakupannya sengaja dibatasi pada smoke test.
it('RootLayout merender tanpa error', async () => {
  await render(<RootLayout />);
});
