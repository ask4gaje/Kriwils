import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { act, fireEvent, render } from '@testing-library/react-native';

import * as api from '@/api/endpoints';
import { useSession } from '@/session/session';
import RegisterScreen from '../app/register';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ register: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

const mockUseMutation = useMutation as jest.Mock;
const mockRegister = api.register as jest.MockedFunction<typeof api.register>;
const mockSignIn = jest.fn();
(useSession as jest.Mock).mockReturnValue({ signIn: mockSignIn });

it('RegisterScreen mendaftar lalu kembali ke layar sebelumnya saat berhasil', async () => {
  const tokens = { access_token: 'a', refresh_token: 'r', user: { display_name: 'Budi' } };
  mockRegister.mockResolvedValueOnce(tokens as never);
  let done: Promise<void> = Promise.resolve();
  mockUseMutation.mockImplementation(({ mutationFn, onSuccess }: any) => ({
    isPending: false,
    mutate: () => {
      done = (async () => onSuccess(await mutationFn()))();
    },
  }));

  const { getByLabelText, getByRole } = await render(<RegisterScreen />);
  await act(async () => {
    fireEvent.changeText(getByLabelText('Nama tampilan'), 'Budi');
  });
  await act(async () => {
    fireEvent.changeText(getByLabelText('Email'), 'budi@example.com');
  });
  await act(async () => {
    fireEvent.changeText(getByLabelText('Kata sandi'), 'rahasiapanjang');
  });
  await act(async () => {
    fireEvent.press(getByRole('button', { name: 'Daftar' }));
    await done;
  });

  expect(mockRegister).toHaveBeenCalledWith('budi@example.com', 'rahasiapanjang', 'Budi');
  expect(mockSignIn).toHaveBeenCalledWith(tokens);
  expect(router.back).toHaveBeenCalled();
});
