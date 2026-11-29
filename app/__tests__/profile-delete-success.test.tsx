import { useMutation, useQuery } from '@tanstack/react-query';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import * as api from '@/api/endpoints';
import { useSession } from '@/session/session';
import ProfileScreen from '../app/(tabs)/profile';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useQuery: jest.fn(), useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ getProfile: jest.fn(), deleteAccount: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

const mockUseMutation = useMutation as jest.Mock;
const mockDeleteAccount = api.deleteAccount as jest.MockedFunction<typeof api.deleteAccount>;

it('ProfileScreen menghapus akun dan keluar saat server mengizinkan', async () => {
  (useQuery as jest.Mock).mockReturnValue({
    isPending: false,
    isError: false,
    data: { display_name: 'Budi', email: 'budi@example.com' },
  });
  const signOut = jest.fn();
  (useSession as jest.Mock).mockReturnValue({ token: 'tok', displayName: 'Budi', signOut });
  mockDeleteAccount.mockResolvedValueOnce(undefined as never);
  mockUseMutation.mockImplementation(({ mutationFn, onSuccess }: any) => ({
    isPending: false,
    isError: false,
    mutate: async () => onSuccess(await mutationFn()),
  }));

  const { getByText } = await render(<ProfileScreen />);
  await act(async () => {
    fireEvent.press(getByText('Hapus akun'));
  });
  await act(async () => {
    fireEvent.press(getByText('Ya, hapus permanen'));
  });

  await waitFor(() => expect(mockDeleteAccount).toHaveBeenCalledWith('tok'));
  expect(signOut).toHaveBeenCalled();
});
