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

it('QuizDetailScreen menampilkan kode gabung dan statistik kuis yang sudah selesai', async () => {
  mockUseQuery.mockImplementation(({ queryKey }: { queryKey: unknown[] }) => {
    if (queryKey[0] === 'quiz') {
      return {
        isPending: false,
        isError: false,
        data: {
          id: 'q1',
          title: 'Kuis Sejarah',
          status: 'completed',
          question_count: 5,
          join_code: 'K7M2QX',
          visibility: 'unlisted',
        },
        refetch: jest.fn(),
      };
    }
    return {
      isPending: false,
      data: {
        attempt_count: 2,
        avg_score_pct: 80,
        distribution: [{ range: '81-100', count: 2 }],
        recent: [{ participant: 'Budi', score: 4, total: 5 }],
      },
    };
  });

  const { findByText, findByLabelText } = await render(<QuizDetailScreen />);
  await findByText('Kuis Sejarah');
  await findByLabelText('Kode K 7 M 2 Q X');
  // Statistik per 10: 80% tampil sebagai 8,0; percobaan terbaru memuat nama dan skor.
  await findByText('8,0');
  await findByText('Budi');
  await findByText('4 / 5');
});
