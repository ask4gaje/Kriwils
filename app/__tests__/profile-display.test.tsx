import { useMutation, useQuery } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';

import { useSession } from '@/session/session';
import ProfileScreen from '../app/(tabs)/profile';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useQuery: jest.fn(), useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ getProfile: jest.fn(), deleteAccount: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

(useMutation as jest.Mock).mockReturnValue({ isPending: false, isError: false, mutate: jest.fn() });

it('ProfileScreen menampilkan nama dan email saat sudah masuk', async () => {
  (useSession as jest.Mock).mockReturnValue({
    token: 'tok',
    displayName: 'Budi',
    signOut: jest.fn(),
  });
  (useQuery as jest.Mock).mockReturnValue({
    isPending: false,
    isError: false,
    data: { display_name: 'Budi', email: 'budi@example.com' },
  });

  const { findByText } = await render(<ProfileScreen />);
  await findByText('Budi');
  await findByText('budi@example.com');
  await findByText('Keluar');
  await findByText('Hapus akun');
});
