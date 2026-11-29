import { useMutation, useQuery } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';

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

it('CreateScreen mengajak masuk saat belum login', async () => {
  (useSession as jest.Mock).mockReturnValue({ token: null });

  const { findByText } = await render(<CreateScreen />);
  await findByText('Masuk untuk melanjutkan');
});
