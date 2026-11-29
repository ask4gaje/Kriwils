import { useQuery } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';

import { useSession } from '@/session/session';
import MyQuizzesScreen from '../app/(tabs)/my-quizzes';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useQuery: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ myQuizzes: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

(useSession as jest.Mock).mockReturnValue({ token: 'tok' });

it('MyQuizzesScreen menampilkan pesan kosong saat belum ada kuis', async () => {
  (useQuery as jest.Mock).mockReturnValue({
    isPending: false,
    isError: false,
    isRefetching: false,
    data: { items: [] },
    refetch: jest.fn(),
  });

  const { findByText } = await render(<MyQuizzesScreen />);
  await findByText('Belum ada kuis');
  await findByText('Buat kuis');
});
