import { useMutation } from '@tanstack/react-query';
import { act, fireEvent, render } from '@testing-library/react-native';

import { useSession } from '@/session/session';
import LoginScreen from '../app/login';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ login: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

(useMutation as jest.Mock).mockReturnValue({ isPending: false, mutate: jest.fn() });
(useSession as jest.Mock).mockReturnValue({ signIn: jest.fn() });

it('LoginScreen menolak kirim dengan email dan kata sandi kosong', async () => {
  const { getByRole, findByText } = await render(<LoginScreen />);
  await act(async () => {
    fireEvent.press(getByRole('button', { name: 'Masuk' }));
  });

  await findByText('Format email tidak valid');
  await findByText('Kata sandi harus 10 sampai 128 karakter');
});
