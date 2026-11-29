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
  const { status, displayName } = useSession();
  return (
    <Text>
      {status}:{displayName}
    </Text>
  );
}

it('SessionProvider berstatus signedIn saat refresh token tersimpan masih berlaku', async () => {
  (SecureStore.getItemAsync as jest.Mock).mockResolvedValue('refresh-lama');
  (api.refreshTokens as jest.MockedFunction<typeof api.refreshTokens>).mockResolvedValueOnce({
    access_token: 'baru',
    refresh_token: 'refresh-baru',
  } as never);
  (api.getProfile as jest.MockedFunction<typeof api.getProfile>).mockResolvedValueOnce({
    display_name: 'Budi',
    email: 'budi@example.com',
  } as never);

  const { findByText } = await render(
    <SessionProvider>
      <Probe />
    </SessionProvider>,
  );

  await findByText('signedIn:Budi');
});
