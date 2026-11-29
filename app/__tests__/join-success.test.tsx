import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { act, fireEvent, render } from '@testing-library/react-native';

import * as api from '@/api/endpoints';
import { setCurrentAttempt } from '@/session/attemptStore';
import JoinScreen from '../app/(tabs)/index';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ startAnonAttempt: jest.fn() }));
jest.mock('@/session/attemptStore', () => ({ setCurrentAttempt: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: () => ({ displayName: null }) }));

const mockUseMutation = useMutation as jest.Mock;
const mockStartAnonAttempt = api.startAnonAttempt as jest.MockedFunction<
  typeof api.startAnonAttempt
>;

it('JoinScreen memulai attempt dan pindah layar saat kode dan nama valid', async () => {
  const attempt = {
    attempt_id: 'a1',
    quiz_id: 'q1',
    questions: [],
    expires_at: '2026-12-01T00:00:00Z',
  };
  mockStartAnonAttempt.mockResolvedValueOnce(attempt as never);
  let done: Promise<void> = Promise.resolve();
  mockUseMutation.mockImplementation(({ mutationFn, onSuccess }: any) => ({
    isPending: false,
    mutate: () => {
      done = (async () => {
        const result = await mutationFn();
        onSuccess(result);
      })();
    },
  }));

  const { getByLabelText, getByText } = await render(<JoinScreen />);
  await act(async () => {
    fireEvent.changeText(getByLabelText('Kode kuis'), 'K7M2QX');
  });
  await act(async () => {
    fireEvent.changeText(getByLabelText('Nama kamu'), 'Budi');
  });
  await act(async () => {
    fireEvent.press(getByText('Mulai'));
    await done;
  });
  expect(mockStartAnonAttempt).toHaveBeenCalledWith('K7M2QX', 'Budi');
  expect(setCurrentAttempt).toHaveBeenCalledWith({ attempt, participant: 'Budi' });
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/play/[attemptId]',
    params: { attemptId: 'a1' },
  });
});
