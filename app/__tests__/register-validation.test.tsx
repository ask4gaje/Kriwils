import { useMutation } from '@tanstack/react-query';
import { act, fireEvent, render } from '@testing-library/react-native';

import { useSession } from '@/session/session';
import RegisterScreen from '../app/register';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ register: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

(useMutation as jest.Mock).mockReturnValue({ isPending: false, mutate: jest.fn() });
(useSession as jest.Mock).mockReturnValue({ signIn: jest.fn() });

it('RegisterScreen menolak kirim dengan nama, email, dan kata sandi kosong', async () => {
  const { getByRole, findByText } = await render(<RegisterScreen />);
  await act(async () => {
    fireEvent.press(getByRole('button', { name: 'Daftar' }));
  });

  await findByText('Nama harus 1 sampai 50 karakter');
  await findByText('Format email tidak valid');
  await findByText('Kata sandi harus 10 sampai 128 karakter');
});
