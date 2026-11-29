import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import * as api from '@/api/endpoints';
import { useSession } from '@/session/session';
import QuizDetailScreen from '../app/quiz/[id]';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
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
const mockUseMutation = useMutation as jest.Mock;
const mockDeleteQuiz = api.deleteQuiz as jest.MockedFunction<typeof api.deleteQuiz>;
(useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'q1' });
(useSession as jest.Mock).mockReturnValue({ token: 'tok' });

it('QuizDetailScreen menghapus kuis lalu kembali ke layar sebelumnya', async () => {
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
    return { isPending: false, data: undefined };
  });
  const invalidateQueries = jest.fn();
  (useQueryClient as jest.Mock).mockReturnValue({ invalidateQueries });
  mockDeleteQuiz.mockResolvedValueOnce(undefined as never);
  mockUseMutation.mockImplementation(({ mutationFn, onSuccess }: any) => ({
    isPending: false,
    mutate: async () => onSuccess(await mutationFn()),
  }));

  (router.canGoBack as jest.Mock).mockReturnValue(true);

  const { getByText } = await render(<QuizDetailScreen />);
  await act(async () => {
    fireEvent.press(getByText('Hapus kuis'));
  });
  expect(mockDeleteQuiz).not.toHaveBeenCalled();
  fireEvent.press(getByText('Ya, hapus permanen'));

  await waitFor(() => expect(mockDeleteQuiz).toHaveBeenCalledWith('tok', 'q1'));
  expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['my-quizzes'] });
  expect(router.back).toHaveBeenCalled();
});

it('halaman yang dibuka langsung pindah ke daftar setelah menghapus', async () => {
  (router.canGoBack as jest.Mock).mockReturnValue(false);
  mockDeleteQuiz.mockResolvedValueOnce(undefined as never);
  const { getByText } = await render(<QuizDetailScreen />);
  await act(async () => {
    fireEvent.press(getByText('Hapus kuis'));
  });
  fireEvent.press(getByText('Ya, hapus permanen'));
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/my-quizzes'));
});
