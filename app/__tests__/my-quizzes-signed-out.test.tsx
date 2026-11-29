import { useQuery } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';

import { useSession } from '@/session/session';
import MyQuizzesScreen from '../app/(tabs)/my-quizzes';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useQuery: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ myQuizzes: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

(useQuery as jest.Mock).mockReturnValue({ isPending: false, isError: false, data: undefined });

it('MyQuizzesScreen mengajak masuk saat belum login', async () => {
  (useSession as jest.Mock).mockReturnValue({ token: null });

  const { findByText } = await render(<MyQuizzesScreen />);
  await findByText('Masuk untuk melanjutkan');
});
