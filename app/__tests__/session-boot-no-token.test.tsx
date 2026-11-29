import { Text } from 'react-native';
import { render } from '@testing-library/react-native';

import * as SecureStore from 'expo-secure-store';
import { SessionProvider, useSession } from '@/session/session';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('@/api/endpoints', () => ({
  refreshTokens: jest.fn(),
  getProfile: jest.fn(),
  logout: jest.fn(),
}));

function Probe() {
  const { status } = useSession();
  return <Text>{status}</Text>;
}

it('SessionProvider berstatus signedOut saat tidak ada refresh token tersimpan', async () => {
  (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(null);

  const { findByText } = await render(
    <SessionProvider>
      <Probe />
    </SessionProvider>,
  );

  await findByText('signedOut');
});
