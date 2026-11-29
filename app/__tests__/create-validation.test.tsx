import { useMutation, useQuery } from '@tanstack/react-query';
import { act, fireEvent, render } from '@testing-library/react-native';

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

(useMutation as jest.Mock).mockReturnValue({ isPending: false, mutate: jest.fn() });
(useQuery as jest.Mock).mockReturnValue({ isPending: false, isError: false, data: undefined });
(useSession as jest.Mock).mockReturnValue({ token: 'tok' });

it('CreateScreen menolak kirim dengan judul dan topik kosong (sumber Topik default)', async () => {
  const { getByRole, findByText } = await render(<CreateScreen />);
  await act(async () => {
    fireEvent.press(getByRole('button', { name: 'Buat kuis' }));
  });

  await findByText('Judul harus 1 sampai 120 karakter');
  await findByText('Topik harus 3 sampai 100 karakter');
});
