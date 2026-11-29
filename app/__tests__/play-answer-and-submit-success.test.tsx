import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { act, fireEvent, render } from '@testing-library/react-native';

import * as api from '@/api/endpoints';
import { clearAttempt, getCurrentAttempt, setLastResult } from '@/session/attemptStore';
import PlayScreen from '../app/play/[attemptId]';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ submitAttempt: jest.fn() }));
jest.mock('@/session/attemptStore', () => ({
  getCurrentAttempt: jest.fn(),
  setLastResult: jest.fn(),
  clearAttempt: jest.fn(),
}));

const mockUseMutation = useMutation as jest.Mock;
const mockSubmitAttempt = api.submitAttempt as jest.MockedFunction<typeof api.submitAttempt>;

it('PlayScreen mengirim jawaban setelah semua soal dijawab', async () => {
  (getCurrentAttempt as jest.Mock).mockReturnValue({
    attempt: {
      attempt_id: 'a1',
      quiz_id: 'q1',
      questions: [{ id: 'q1-1', text: 'Kapan merdeka?', options: ['1945', '1950'] }],
      expires_at: '2026-12-01T00:00:00Z',
    },
    participant: 'Budi',
  });
  const result = { attempt_id: 'a1', score: 1, total: 1, review: [] };
  mockSubmitAttempt.mockResolvedValueOnce(result as never);
  let done: Promise<void> = Promise.resolve();
  mockUseMutation.mockImplementation(({ mutationFn, onSuccess }: any) => ({
    isPending: false,
    mutate: () => {
      done = (async () => onSuccess(await mutationFn()))();
    },
  }));

  const { findByText } = await render(<PlayScreen />);
  await findByText(/Kapan merdeka\?/);
  await act(async () => {
    fireEvent.press(await findByText('1945'));
  });
  await act(async () => {
    fireEvent.press(await findByText('Kirim jawaban'));
    await done;
  });

  expect(mockSubmitAttempt).toHaveBeenCalledWith('a1', [{ question_id: 'q1-1', option_index: 0 }]);
  expect(setLastResult).toHaveBeenCalledWith(result);
  expect(clearAttempt).toHaveBeenCalled();
  expect(router.replace).toHaveBeenCalledWith('/result');
});
