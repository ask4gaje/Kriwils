import { useMutation, useQuery } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';

import { useSession } from '@/session/session';
import ProfileScreen from '../app/(tabs)/profile';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useQuery: jest.fn(), useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ getProfile: jest.fn(), deleteAccount: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

(useQuery as jest.Mock).mockReturnValue({ isPending: false, isError: false, data: undefined });
(useMutation as jest.Mock).mockReturnValue({ isPending: false, isError: false, mutate: jest.fn() });

it('ProfileScreen mengajak masuk saat belum login', async () => {
  (useSession as jest.Mock).mockReturnValue({ token: null, displayName: null, signOut: jest.fn() });

  const { findByText } = await render(<ProfileScreen />);
  await findByText('Masuk untuk melanjutkan');
  await findByText('Masuk');
});
