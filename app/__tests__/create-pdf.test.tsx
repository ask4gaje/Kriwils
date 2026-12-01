import { useMutation, useQuery } from '@tanstack/react-query';
import { act, fireEvent, render } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { ApiError } from '@/api/client';
import { useSession } from '@/session/session';
import CreateScreen from '../app/(tabs)/create';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({
  useMutation: jest.fn(),
  useQuery: jest.fn(),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock('@/api/endpoints', () => ({ createQuiz: jest.fn(), createQuizFromPdf: jest.fn() }));
jest.mock('@/session/session', () => ({ useSession: jest.fn() }));

const pick = DocumentPicker.getDocumentAsync as jest.Mock;
const file = (size: number) => ({
  canceled: false,
  assets: [{ name: 'materi.pdf', size, uri: 'file:///materi.pdf' }],
});

beforeEach(() => {
  (useQuery as jest.Mock).mockReturnValue({ isPending: false, isError: false, data: undefined });
  (useSession as jest.Mock).mockReturnValue({ token: 'tok' });
  (useMutation as jest.Mock).mockReturnValue({
    isPending: false,
    mutate: jest.fn(),
    reset: jest.fn(),
  });
});

async function openPdf() {
  const view = await render(<CreateScreen />);
  await act(async () => {
    fireEvent.press(view.getByText('PDF'));
  });
  return view;
}

const choose = (view: Awaited<ReturnType<typeof openPdf>>) =>
  act(async () => {
    fireEvent.press(view.getByLabelText('Pilih berkas PDF'));
  });

it('belum memilih, lalu terpilih dengan nama dan ukuran', async () => {
  pick.mockResolvedValueOnce(file(1_468_006));
  const view = await openPdf();
  await view.findByText('Paling besar 5 MB');
  await view.findByText(/penyedia AI pihak ketiga/);
  await choose(view);
  await view.findByText('materi.pdf');
  await view.findByText('1,4 MB');
});

it('menolak berkas di atas 5 MB tanpa mengunggah', async () => {
  pick.mockResolvedValueOnce(file(6 * 1024 * 1024));
  const view = await openPdf();
  await choose(view);
  await view.findByText('Berkas terlalu besar. PDF paling besar 5 MB.');
});

it.each([
  [new ApiError(422, 'pdf_unreadable', 'x', 'client'), /tidak berisi teks/],
  [new ApiError(503, 'upstream_unavailable', 'x', 'server'), /Layanan kuis tidak tersedia/],
])('menampilkan galat unggah %#', async (error, message) => {
  (useMutation as jest.Mock).mockImplementation(({ onError }) => ({
    isPending: false,
    reset: jest.fn(),
    mutate: () => onError?.(error),
  }));
  pick.mockResolvedValueOnce(file(1000));
  const view = await openPdf();
  await choose(view);
  await act(async () => {
    fireEvent.changeText(view.getByLabelText('Judul'), 'Tata Surya');
  });
  await act(async () => {
    fireEvent.press(view.getByRole('button', { name: 'Buat kuis' }));
  });
  await view.findByText(message);
});

it('menampilkan keadaan mengunggah', async () => {
  (useMutation as jest.Mock).mockReturnValue({
    isPending: true,
    reset: jest.fn(),
    mutate: jest.fn(),
  });
  const busy = await openPdf();
  await busy.findByText('Mengunggah dan membaca PDF');
});

it('membuka halaman kuis setelah unggah berhasil, seperti sumber lain', async () => {
  (useMutation as jest.Mock).mockImplementation(({ onSuccess }) => ({
    isPending: false,
    reset: jest.fn(),
    mutate: () => onSuccess?.({ id: 'q1', truncated: true }),
  }));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    buttons?.[0]?.onPress?.();
  });
  pick.mockResolvedValueOnce(file(1000));
  const view = await openPdf();
  await choose(view);
  await act(async () => {
    fireEvent.changeText(view.getByLabelText('Judul'), 'Tata Surya');
  });
  await act(async () => {
    fireEvent.press(view.getByRole('button', { name: 'Buat kuis' }));
  });
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/quiz/[id]',
    params: { id: 'q1', truncated: '1' },
  });
  alert.mockRestore();
});
