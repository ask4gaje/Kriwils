import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { fireEvent, render } from '@testing-library/react-native';

import { getCurrentAttempt } from '@/session/attemptStore';
import PlayScreen from '../app/play/[attemptId]';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ submitAttempt: jest.fn() }));
jest.mock('@/session/attemptStore', () => ({
  getCurrentAttempt: jest.fn(),
  setLastResult: jest.fn(),
  clearAttempt: jest.fn(),
}));

(useMutation as jest.Mock).mockReturnValue({ isPending: false, mutate: jest.fn() });

it('PlayScreen menampilkan pesan tidak ditemukan saat tidak ada attempt tersimpan', async () => {
  (getCurrentAttempt as jest.Mock).mockReturnValue(null);

  const { findByText, getByText } = await render(<PlayScreen />);
  await findByText('Kode tidak ditemukan');
  fireEvent.press(getByText('Gabung'));
  expect(router.back).toHaveBeenCalled();
});
