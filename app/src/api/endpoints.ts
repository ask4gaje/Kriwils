import { request, type Envelope } from './client';

export interface Tokens {
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: { display_name: string };
}

export interface Profile {
  email: string;
  display_name: string;
  created_at: string;
  is_admin: boolean;
}

export type Difficulty = 'easy' | 'medium' | 'hard';
export type Visibility = 'private' | 'unlisted' | 'public';
export type QuizStatus = 'pending' | 'completed' | 'failed';

export interface QuizView {
  id: string;
  status: QuizStatus;
  client_ref: string | null;
  title: string;
  question_count: number;
  difficulty: Difficulty;
  version: number;
  visibility: Visibility;
  show_answers?: boolean;
  max_attempts?: number;
  join_code?: string;
  error?: string;
}

export interface JoinInfo {
  quiz_id: string;
  title: string;
  question_count: number;
  difficulty: Difficulty;
  status: QuizStatus;
}

export interface AttemptQuestion {
  id: string;
  text: string;
  options: string[];
}

export interface AttemptStart {
  attempt_id: string;
  quiz_id: string;
  questions: AttemptQuestion[];
  expires_at: string;
}

export interface Review {
  question_id: string;
  chosen_index: number;
  correct_index: number;
  explanation: string;
}

export interface SubmitResult {
  attempt_id: string;
  score: number;
  total: number;
  review: Review[];
}

export interface MyQuizItem {
  id: string;
  title: string;
  status: QuizStatus;
  question_count: number;
  difficulty: Difficulty;
  visibility: Visibility;
  join_code: string;
  created_at: string;
  attempt_count: number;
}

export interface MaterialItem {
  ref: string;
  title: string;
  summary?: string;
  category?: string;
  read_min?: number;
  region?: string;
}

export interface Material {
  source_ref: string;
  title: string;
  text: string;
  truncated: boolean;
}

export interface Stats {
  attempt_count: number;
  avg_score_pct: number | null;
  distribution: { range: string; count: number }[];
  recent: { participant: string; score: number; total: number; submitted_at: string }[];
}

// Auth
export const login = (email: string, password: string) =>
  request<Tokens>('/api/v1/auth/login', { method: 'POST', body: { email, password } });

export const register = (email: string, password: string, display_name: string) =>
  request<Tokens>('/api/v1/auth/register', {
    method: 'POST',
    body: { email, password, display_name },
  });

export const logout = (refresh_token: string) =>
  request<void>('/api/v1/auth/logout', { method: 'POST', body: { refresh_token } });

export const refreshTokens = (refresh_token: string) =>
  request<Omit<Tokens, 'user'>>('/api/v1/auth/refresh', {
    method: 'POST',
    body: { refresh_token },
  });

export const getProfile = (token: string) => request<Profile>('/api/v1/me', { token });

export const deleteAccount = (token: string) =>
  request<void>('/api/v1/me', { method: 'DELETE', token });

// Quizzes (teacher)
export const createQuiz = (token: string, body: Record<string, unknown>) =>
  request<{ id: string; status: QuizStatus; join_code: string; version: number }>(
    '/api/v1/quizzes',
    { method: 'POST', body, token },
  );

export const getQuiz = (token: string | null, id: string) =>
  request<QuizView>(`/api/v1/quizzes/${encodeURIComponent(id)}`, { token });

export const patchQuiz = (
  token: string,
  id: string,
  body: {
    title?: string;
    visibility?: Visibility;
    show_answers?: boolean;
    max_attempts?: number;
  },
) =>
  request<QuizView>(`/api/v1/quizzes/${encodeURIComponent(id)}`, { method: 'PATCH', body, token });

export const deleteQuiz = (token: string, id: string) =>
  request<void>(`/api/v1/quizzes/${encodeURIComponent(id)}`, { method: 'DELETE', token });

export const myQuizzes = (token: string) =>
  request<{ items: MyQuizItem[]; total: number }>('/api/v1/me/quizzes', {
    token,
    query: { page_size: 50 },
  });

export const quizStats = (token: string, id: string) =>
  request<Stats>(`/api/v1/quizzes/${encodeURIComponent(id)}/stats`, { token });

// Participants
export const joinInfo = (code: string) =>
  request<JoinInfo>(`/api/v1/join/${encodeURIComponent(code)}`);

export const startAnonAttempt = (join_code: string, participant_name: string) =>
  request<AttemptStart>('/api/v1/attempts', {
    method: 'POST',
    body: { join_code, participant_name },
  });

export const submitAttempt = (
  attemptId: string,
  answers: { question_id: string; option_index: number }[],
) =>
  request<SubmitResult>(`/api/v1/attempts/${encodeURIComponent(attemptId)}/submit`, {
    method: 'POST',
    body: { answers },
  });

// Neighbour material sources (through the integration layer)
export const healthTopicList = () =>
  request<Envelope<{ items: MaterialItem[] }>>('/api/v1/material-sources/health-topics');

export const healthTopicMaterial = (id: string) =>
  request<Envelope<{ material: Material }>>(
    `/api/v1/material-sources/health-topics/${encodeURIComponent(id)}`,
  );

export const destinationSearch = (q: string) =>
  request<Envelope<{ items: MaterialItem[] }>>('/api/v1/material-sources/destination-stories', {
    query: { q },
  });

export const destinationMaterial = (id: string) =>
  request<Envelope<{ material: Material }>>(
    `/api/v1/material-sources/destination-stories/${encodeURIComponent(id)}`,
  );

// PDF diurai di IL. Unggahan butuh waktu jauh lebih lama dari bawaan 10 detik.
export function createQuizFromPdf(
  token: string,
  fields: { title: string; question_count: number; difficulty: Difficulty; visibility: string },
  file: Blob,
  name: string,
) {
  const form = new FormData();
  form.append('file', file, name);
  for (const [k, v] of Object.entries(fields)) form.append(k, String(v));
  return request<{ id: string; truncated?: boolean }>('/api/v1/quizzes/from-pdf', {
    method: 'POST',
    token,
    body: form,
    timeoutMs: 60_000,
  });
}
