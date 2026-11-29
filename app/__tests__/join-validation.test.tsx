import { useMutation } from '@tanstack/react-query';
import { act, fireEvent, render } from '@testing-library/react-native';

import JoinScreen from '../app/(tabs)/index';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ startAnonAttempt: jest.fn() }));
jest.mock('@/session/attemptStore', () => ({ setCurrentAttempt: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: () => ({ displayName: null }) }));

const mockUseMutation = useMutation as jest.Mock;

it('JoinScreen menolak kirim dengan kode dan nama kosong', async () => {
  mockUseMutation.mockReturnValue({ isPending: false, mutate: jest.fn() });

  const { getByText, findByText } = await render(<JoinScreen />);
  await act(async () => {
    fireEvent.press(getByText('Mulai'));
  });

  await findByText('Kode terdiri dari 6 huruf atau angka');
  await findByText('Nama harus 1 sampai 40 karakter');
});
