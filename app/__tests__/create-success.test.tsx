import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { act, fireEvent, render } from '@testing-library/react-native';

import * as api from '@/api/endpoints';
import { useSession } from '@/session/session';
import CreateScreen from '../app/(tabs)/create';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({
  useMutation: jest.fn(),
  useQuery: jest.fn(),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock('@/api/endpoints', () => ({
  createQuiz: jest.fn(),
  healthTopicList: jest.fn(),
  healthTopicMaterial: jest.fn(),
  destinationSearch: jest.fn(),
  destinationMaterial: jest.fn(),
}));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

const mockUseMutation = useMutation as jest.Mock;
const mockCreateQuiz = api.createQuiz as jest.MockedFunction<typeof api.createQuiz>;
(useQuery as jest.Mock).mockReturnValue({ isPending: false, isError: false, data: undefined });
(useSession as jest.Mock).mockReturnValue({ token: 'tok' });

it('CreateScreen membuat kuis dari topik lalu menampilkan konfirmasi', async () => {
  mockCreateQuiz.mockResolvedValueOnce({ id: 'q1' } as never);
  let done: Promise<void> = Promise.resolve();
  mockUseMutation.mockImplementation(({ mutationFn, onSuccess }: any) => ({
    isPending: false,
    mutate: () => {
      done = (async () => onSuccess(await mutationFn()))();
    },
  }));
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _msg, buttons) => {
    buttons?.[0]?.onPress?.();
  });

  const { getByLabelText, getByRole } = await render(<CreateScreen />);
  await act(async () => {
    fireEvent.changeText(getByLabelText('Judul'), 'Kuis Sejarah');
  });
  await act(async () => {
    fireEvent.changeText(getByLabelText('Topik'), 'Sejarah kemerdekaan Indonesia');
  });
  await act(async () => {
    fireEvent.press(getByRole('button', { name: 'Buat kuis' }));
    await done;
  });

  expect(mockCreateQuiz).toHaveBeenCalledWith('tok', {
    title: 'Kuis Sejarah',
    question_count: 10,
    difficulty: 'medium',
    visibility: 'unlisted',
    topic: 'Sejarah kemerdekaan Indonesia',
  });
  expect(router.push).toHaveBeenCalledWith({ pathname: '/quiz/[id]', params: { id: 'q1' } });
});
