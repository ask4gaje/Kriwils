import { Text } from 'react-native';
import { render } from '@testing-library/react-native';

import * as SecureStore from 'expo-secure-store';
import * as api from '@/api/endpoints';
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

it('SessionProvider berstatus signedOut saat refresh token ditolak server', async () => {
  (SecureStore.getItemAsync as jest.Mock).mockResolvedValue('refresh-kedaluwarsa');
  (api.refreshTokens as jest.MockedFunction<typeof api.refreshTokens>).mockRejectedValueOnce(
    new Error('unauthorized'),
  );

  const { findByText } = await render(
    <SessionProvider>
      <Probe />
    </SessionProvider>,
  );

  await findByText('signedOut');
});
