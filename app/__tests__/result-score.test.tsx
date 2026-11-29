import { render } from '@testing-library/react-native';

import { getLastResult } from '@/session/attemptStore';
import ResultScreen from '../app/result';

jest.mock('expo-router', () => ({ router: { dismissAll: jest.fn() } }));
jest.mock('@/session/attemptStore', () => ({
  getLastResult: jest.fn(),
  getLastQuestions: jest.fn(() => [
    { id: 'q1-1', text: 'Kapan Borobudur dibangun?', options: ['Abad ke-8', 'Abad ke-12'] },
  ]),
}));

it('ResultScreen menampilkan skor dan pembahasan tiap soal', async () => {
  (getLastResult as jest.Mock).mockReturnValue({
    attempt_id: 'a1',
    score: 4,
    total: 5,
    review: [
      {
        question_id: 'q1-1',
        chosen_index: 0,
        correct_index: 0,
        explanation: 'Dibangun abad ke-8.',
      },
    ],
  });

  const { findByText } = await render(<ResultScreen />);
  await findByText('4');
  await findByText('dari 5');
  await findByText('Kapan Borobudur dibangun?');
  await findByText('Jawabanmu: Abad ke-8');
});
