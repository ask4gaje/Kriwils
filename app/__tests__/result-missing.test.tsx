import { router } from 'expo-router';
import { fireEvent, render } from '@testing-library/react-native';

import { getLastResult } from '@/session/attemptStore';
import ResultScreen from '../app/result';

jest.mock('expo-router', () => ({ router: { dismissAll: jest.fn() } }));
jest.mock('@/session/attemptStore', () => ({
  getLastResult: jest.fn(),
  getLastQuestions: jest.fn(() => null),
}));

it('ResultScreen menampilkan pesan tidak ditemukan saat belum ada hasil tersimpan', async () => {
  (getLastResult as jest.Mock).mockReturnValue(null);

  const { findByText, getByText } = await render(<ResultScreen />);
  await findByText('Kode tidak ditemukan');
  fireEvent.press(getByText('Selesai'));
  expect(router.dismissAll).toHaveBeenCalled();
});
