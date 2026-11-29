import { useQuery } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';

import { useSession } from '@/session/session';
import MyQuizzesScreen from '../app/(tabs)/my-quizzes';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useQuery: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ myQuizzes: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

(useSession as jest.Mock).mockReturnValue({ token: 'tok' });

it('MyQuizzesScreen menampilkan daftar kuis milik guru', async () => {
  (useQuery as jest.Mock).mockReturnValue({
    isPending: false,
    isError: false,
    isRefetching: false,
    data: {
      items: [
        { id: 'q1', title: 'Kuis Sejarah', status: 'ready', join_code: 'K7M2QX', attempt_count: 3 },
      ],
    },
    refetch: jest.fn(),
  });

  const { findByText, findByLabelText } = await render(<MyQuizzesScreen />);
  await findByText('Kuis Sejarah');
  await findByLabelText(/Kode K7M2QX/);
  await findByText(/3 percobaan/);
});
