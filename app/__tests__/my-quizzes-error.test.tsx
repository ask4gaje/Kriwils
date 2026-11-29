import { useQuery } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';

import { useSession } from '@/session/session';
import MyQuizzesScreen from '../app/(tabs)/my-quizzes';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useQuery: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ myQuizzes: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));
jest.mock('@/lib/errors', () => ({ messageFor: () => 'Gagal memuat, periksa koneksi internet' }));

(useSession as jest.Mock).mockReturnValue({ token: 'tok' });

it('MyQuizzesScreen menampilkan galat dengan tombol coba lagi', async () => {
  const refetch = jest.fn();
  (useQuery as jest.Mock).mockReturnValue({
    isPending: false,
    isError: true,
    isRefetching: false,
    error: new Error('network'),
    data: undefined,
    refetch,
  });

  const { findByText } = await render(<MyQuizzesScreen />);
  await findByText('Gagal memuat, periksa koneksi internet');
  fireEvent.press(await findByText('Coba lagi'));
  expect(refetch).toHaveBeenCalled();
});
