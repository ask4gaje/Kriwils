import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { render } from '@testing-library/react-native';

import { useSession } from '@/session/session';
import QuizDetailScreen from '../app/quiz/[id]';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useLocalSearchParams: jest.fn(),
}));
jest.mock('@tanstack/react-query', () => ({
  useQuery: jest.fn(),
  useMutation: jest.fn(),
  useQueryClient: jest.fn(),
}));
jest.mock('@/api/endpoints', () => ({
  getQuiz: jest.fn(),
  quizStats: jest.fn(),
  patchQuiz: jest.fn(),
  deleteQuiz: jest.fn(),
}));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

const mockUseQuery = useQuery as jest.Mock;
(useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'q1' });
(useSession as jest.Mock).mockReturnValue({ token: 'tok' });
(useQueryClient as jest.Mock).mockReturnValue({ invalidateQueries: jest.fn() });
(useMutation as jest.Mock).mockReturnValue({ isPending: false, mutate: jest.fn() });

it('QuizDetailScreen menampilkan pesan gagal saat pembuatan kuis gagal', async () => {
  mockUseQuery.mockImplementation(({ queryKey }: { queryKey: unknown[] }) => {
    if (queryKey[0] === 'quiz') {
      return {
        isPending: false,
        isError: false,
        data: {
          id: 'q1',
          title: 'Kuis Sejarah',
          status: 'failed',
          error: 'LLM tidak tersedia',
          question_count: 0,
        },
        refetch: jest.fn(),
      };
    }
    return { isPending: false, data: undefined };
  });

  const { findByText } = await render(<QuizDetailScreen />);
  await findByText('Kuis gagal dibuat');
  await findByText('LLM tidak tersedia');
});
