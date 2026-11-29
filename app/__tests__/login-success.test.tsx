import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { act, fireEvent, render } from '@testing-library/react-native';

import * as api from '@/api/endpoints';
import { useSession } from '@/session/session';
import LoginScreen from '../app/login';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ useMutation: jest.fn() }));
jest.mock('@/api/endpoints', () => ({ login: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

const mockUseMutation = useMutation as jest.Mock;
const mockLogin = api.login as jest.MockedFunction<typeof api.login>;
const mockSignIn = jest.fn();
(useSession as jest.Mock).mockReturnValue({ signIn: mockSignIn });

it('LoginScreen masuk lalu kembali ke layar sebelumnya saat kredensial benar', async () => {
  const tokens = { access_token: 'a', refresh_token: 'r', user: { display_name: 'Budi' } };
  mockLogin.mockResolvedValueOnce(tokens as never);
  let done: Promise<void> = Promise.resolve();
  mockUseMutation.mockImplementation(({ mutationFn, onSuccess }: any) => ({
    isPending: false,
    mutate: () => {
      done = (async () => onSuccess(await mutationFn()))();
    },
  }));

  const { getByLabelText, getByRole } = await render(<LoginScreen />);
  await act(async () => {
    fireEvent.changeText(getByLabelText('Email'), 'budi@example.com');
  });
  await act(async () => {
    fireEvent.changeText(getByLabelText('Kata sandi'), 'rahasiapanjang');
  });
  await act(async () => {
    fireEvent.press(getByRole('button', { name: 'Masuk' }));
    await done;
  });

  expect(mockLogin).toHaveBeenCalledWith('budi@example.com', 'rahasiapanjang');
  expect(mockSignIn).toHaveBeenCalledWith(tokens);
  expect(router.back).toHaveBeenCalled();
});
