import { useMutation, useQuery } from '@tanstack/react-query';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import { useSession } from '@/session/session';
import ProfileScreen from '../app/(tabs)/profile';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useQuery: jest.fn(), useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ getProfile: jest.fn(), deleteAccount: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

const mockUseMutation = useMutation as jest.Mock;

it('ProfileScreen menampilkan banner gagal saat hapus akun ditolak server', async () => {
  const signOut = jest.fn();
  (useSession as jest.Mock).mockReturnValue({ token: 'tok', displayName: 'Budi', signOut });
  (useQuery as jest.Mock).mockReturnValue({
    isPending: false,
    isError: false,
    data: { display_name: 'Budi', email: 'budi@example.com' },
  });
  const mutate = jest.fn();
  mockUseMutation.mockReturnValue({ isPending: false, isError: true, mutate });

  const { getByText, findByText } = await render(<ProfileScreen />);
  await act(async () => {
    fireEvent.press(getByText('Hapus akun'));
  });
  await act(async () => {
    fireEvent.press(getByText('Ya, hapus permanen'));
  });

  await findByText('Akun belum dihapus. Coba lagi nanti.');
  expect(mutate).toHaveBeenCalled();
  expect(signOut).not.toHaveBeenCalled();
});
